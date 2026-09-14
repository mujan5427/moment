import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { dateToIso } from "@/lib/serialize";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ token: string; participantId: string }> },
) {
  const { token, participantId } = await params;

  const participant = await prisma.participant.findUnique({
    where: { id: participantId },
    include: { moment: true, availability: true },
  });
  if (!participant || participant.moment.inviteToken !== token) {
    return NextResponse.json({ error: "Participant not found" }, { status: 404 });
  }

  const dates = participant.availability
    .map((a) => dateToIso(a.date))
    .sort();

  return NextResponse.json({
    id: participant.id,
    displayName: participant.displayName,
    dates,
  });
}
