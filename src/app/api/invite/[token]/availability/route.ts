import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { parseIsoDate, isDateInRange } from "@/lib/dates";
import { submitAvailabilitySchema } from "@/lib/validators/moment";
import { badRequest, notFound, validationError } from "@/lib/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ token: string }>;
};

export async function PUT(request: Request, ctx: RouteContext) {
  const { token } = await ctx.params;

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return badRequest("request body must be valid JSON");
  }

  const parsed = submitAvailabilitySchema.safeParse(json);
  if (!parsed.success) {
    return validationError(parsed.error);
  }

  const { display_name, timezone, dates } = parsed.data;
  const displayName = display_name.trim();

  const moment = await prisma.moment.findUnique({
    where: { inviteToken: token },
    select: { id: true, dateStart: true, dateEnd: true },
  });

  if (!moment) {
    return notFound("moment_not_found");
  }

  const parsedDates = dates.map(parseIsoDate);

  for (const date of parsedDates) {
    if (!isDateInRange(date, moment.dateStart, moment.dateEnd)) {
      return badRequest("one or more dates fall outside the moment date range");
    }
  }

  const uniqueDates = Array.from(
    new Map(parsedDates.map((d) => [d.getTime(), d])).values(),
  );

  const result = await prisma.$transaction(async (tx) => {
    // Match participants by (momentId, displayName). We don't have a DB-level
    // unique constraint on that pair (see schema), so we look up first and
    // then create-or-update. Concurrent submissions for the same name are
    // acceptable in an MVP with a small poll audience.
    const existing = await tx.participant.findFirst({
      where: { momentId: moment.id, displayName },
      select: { id: true },
    });

    const participant = existing
      ? await tx.participant.update({
          where: { id: existing.id },
          data: {
            timezone: timezone ?? null,
            status: "SUBMITTED",
          },
          select: { id: true },
        })
      : await tx.participant.create({
          data: {
            momentId: moment.id,
            displayName,
            timezone: timezone ?? null,
            status: "SUBMITTED",
          },
          select: { id: true },
        });

    await tx.availabilityDate.deleteMany({
      where: { participantId: participant.id },
    });

    if (uniqueDates.length > 0) {
      await tx.availabilityDate.createMany({
        data: uniqueDates.map((date) => ({
          participantId: participant.id,
          date,
        })),
      });
    }

    return participant;
  });

  return NextResponse.json({
    participant_id: result.id,
    moment_id: moment.id,
  });
}
