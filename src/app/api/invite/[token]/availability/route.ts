import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { availabilityRejectionMessage, formatIsoDate, parseIsoDate } from "@/lib/dates";
import { submitAvailabilitySchema } from "@/lib/validators/moment";
import {
  badRequest,
  conflict,
  notFound,
  validationError,
} from "@/lib/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ token: string }>;
};

// Stable error codes returned by this endpoint. Keep in sync with the README.
const DISPLAY_NAME_TAKEN = "display_name_taken";
const PARTICIPANT_NOT_FOUND = "participant_not_found";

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

  const { participant_id, display_name, timezone, dates } = parsed.data;
  const displayName = display_name.trim();
  const participantId = participant_id?.trim();

  const moment = await prisma.moment.findUnique({
    where: { inviteToken: token },
    select: {
      id: true,
      dateMode: true,
      dateStart: true,
      dateEnd: true,
      candidateDates: { select: { date: true } },
    },
  });

  if (!moment) {
    return notFound("moment_not_found");
  }

  const rejection = availabilityRejectionMessage({
    dateMode: moment.dateMode,
    submitted: dates,
    dateStart: moment.dateStart,
    dateEnd: moment.dateEnd,
    candidateDates: moment.candidateDates.map((row) => formatIsoDate(row.date)),
  });
  if (rejection) {
    return badRequest(rejection);
  }

  const parsedDates = dates.map(parseIsoDate);

  const uniqueDates = Array.from(
    new Map(parsedDates.map((d) => [d.getTime(), d])).values(),
  );

  try {
    const result = await prisma.$transaction(async (tx) => {
      let participantRowId: string;

      if (participantId) {
        // Editing an existing participant: the id is the source of truth.
        const existing = await tx.participant.findUnique({
          where: { id: participantId },
          select: { id: true, momentId: true, displayName: true },
        });

        if (!existing || existing.momentId !== moment.id) {
          return { kind: "participant_not_found" as const };
        }

        if (existing.displayName !== displayName) {
          // Renaming: make sure the new name is not already taken by a
          // *different* participant in this moment. The DB-level unique
          // constraint below is the ultimate arbiter; this pre-check gives
          // us a nicer error body without a race.
          const clash = await tx.participant.findFirst({
            where: {
              momentId: moment.id,
              displayName,
              NOT: { id: existing.id },
            },
            select: { id: true },
          });
          if (clash) {
            return { kind: "display_name_taken" as const };
          }
        }

        await tx.participant.update({
          where: { id: existing.id },
          data: {
            displayName,
            timezone: timezone ?? null,
            status: "SUBMITTED",
          },
        });
        participantRowId = existing.id;
      } else {
        // First-time submission: names must be unique per moment.
        const existingByName = await tx.participant.findFirst({
          where: { momentId: moment.id, displayName },
          select: { id: true },
        });
        if (existingByName) {
          return { kind: "display_name_taken" as const };
        }

        const created = await tx.participant.create({
          data: {
            momentId: moment.id,
            displayName,
            timezone: timezone ?? null,
            status: "SUBMITTED",
          },
          select: { id: true },
        });
        participantRowId = created.id;
      }

      await tx.availabilityDate.deleteMany({
        where: { participantId: participantRowId },
      });

      if (uniqueDates.length > 0) {
        await tx.availabilityDate.createMany({
          data: uniqueDates.map((date) => ({
            participantId: participantRowId,
            date,
          })),
        });
      }

      return { kind: "ok" as const, participantId: participantRowId };
    });

    if (result.kind === "participant_not_found") {
      return notFound(PARTICIPANT_NOT_FOUND);
    }
    if (result.kind === "display_name_taken") {
      return conflict(
        DISPLAY_NAME_TAKEN,
        "another participant in this moment is already using this display name",
      );
    }

    return NextResponse.json({
      participant_id: result.participantId,
      moment_id: moment.id,
    });
  } catch (err) {
    // Two concurrent first-time submissions with the same display name will
    // race past the in-transaction check above; the DB-level
    // @@unique([momentId, displayName]) constraint stops the second one.
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return conflict(
        DISPLAY_NAME_TAKEN,
        "another participant in this moment is already using this display name",
      );
    }
    throw err;
  }
}
