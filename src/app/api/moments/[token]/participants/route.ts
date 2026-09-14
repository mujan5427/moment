import { NextResponse } from "next/server";
import { ParticipantStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { submitAvailabilityInputSchema } from "@/lib/schemas";
import { dateToIso, isoToDate } from "@/lib/serialize";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = submitAvailabilityInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 },
    );
  }

  const moment = await prisma.moment.findUnique({
    where: { inviteToken: token },
  });
  if (!moment) {
    return NextResponse.json({ error: "Moment not found" }, { status: 404 });
  }

  const dedupedDates = Array.from(new Set(parsed.data.dates)).sort();
  const startIso = dateToIso(moment.dateStart);
  const endIso = dateToIso(moment.dateEnd);
  const filteredDates = dedupedDates.filter((d) => d >= startIso && d <= endIso);

  try {
    const participant = await prisma.$transaction(async (tx) => {
      let p = parsed.data.participantId
        ? await tx.participant.findUnique({ where: { id: parsed.data.participantId } })
        : null;

      if (p && p.momentId !== moment.id) {
        // participantId belongs to a different moment: ignore it and create a
        // fresh participant on this one instead of leaking cross-moment edits.
        p = null;
      }

      if (p) {
        await tx.participant.update({
          where: { id: p.id },
          data: {
            displayName: parsed.data.displayName.trim(),
            status: ParticipantStatus.SUBMITTED,
          },
        });
        await tx.availabilityDate.deleteMany({ where: { participantId: p.id } });
      } else {
        p = await tx.participant.create({
          data: {
            momentId: moment.id,
            displayName: parsed.data.displayName.trim(),
            status: ParticipantStatus.SUBMITTED,
          },
        });
      }

      if (filteredDates.length > 0) {
        await tx.availabilityDate.createMany({
          data: filteredDates.map((iso) => ({
            participantId: p!.id,
            date: isoToDate(iso),
          })),
          skipDuplicates: true,
        });
      }

      return p;
    });

    return NextResponse.json({
      id: participant.id,
      displayName: participant.displayName,
      dates: filteredDates,
    });
  } catch (err) {
    console.error("[POST /api/moments/:token/participants]", err);
    return NextResponse.json({ error: "Failed to save availability" }, { status: 500 });
  }
}
