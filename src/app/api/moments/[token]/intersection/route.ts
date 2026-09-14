import { NextResponse } from "next/server";
import { ParticipantStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { IntersectionEntry } from "@/lib/schemas";
import { dateToIso } from "@/lib/serialize";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  const moment = await prisma.moment.findUnique({
    where: { inviteToken: token },
    include: {
      participants: {
        where: { status: ParticipantStatus.SUBMITTED },
        include: { availability: true },
      },
    },
  });
  if (!moment) {
    return NextResponse.json({ error: "Moment not found" }, { status: 404 });
  }

  const participants = moment.participants;
  const total = participants.length;

  const byDate = new Map<string, string[]>();
  for (const p of participants) {
    for (const a of p.availability) {
      const iso = dateToIso(a.date);
      const arr = byDate.get(iso) ?? [];
      arr.push(p.displayName);
      byDate.set(iso, arr);
    }
  }

  const entries: IntersectionEntry[] = Array.from(byDate.entries())
    .map(([date, voters]) => {
      voters.sort((a, b) => a.localeCompare(b));
      const voterSet = new Set(voters);
      const nonVoters = participants
        .filter((p) => !voterSet.has(p.displayName))
        .map((p) => p.displayName)
        .sort((a, b) => a.localeCompare(b));
      return {
        date,
        count: voters.length,
        total,
        isUnanimous: total > 0 && voters.length === total,
        voters,
        nonVoters,
      };
    })
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  return NextResponse.json({ total, entries });
}
