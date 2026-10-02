import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { calendarDatesForMoment, formatIsoDate } from "@/lib/dates";
import { notFound } from "@/lib/http";
import { computeIntersection } from "@/lib/intersection";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ token: string }>;
};

export async function GET(_request: Request, ctx: RouteContext) {
  const { token } = await ctx.params;

  const moment = await prisma.moment.findUnique({
    where: { inviteToken: token },
    select: {
      id: true,
      dateMode: true,
      dateStart: true,
      dateEnd: true,
      candidateDates: { select: { date: true }, orderBy: { date: "asc" } },
      participants: {
        where: { status: "SUBMITTED" },
        select: {
          displayName: true,
          availability: { select: { date: true } },
        },
      },
    },
  });

  if (!moment) {
    return notFound("moment_not_found");
  }

  const allDates = calendarDatesForMoment({
    dateMode: moment.dateMode,
    dateStart: moment.dateStart,
    dateEnd: moment.dateEnd,
    candidateDates: moment.candidateDates.map((row) => formatIsoDate(row.date)),
  });

  const submissions = moment.participants.map((p) => ({
    displayName: p.displayName,
    dates: p.availability.map((a) => formatIsoDate(a.date)),
  }));

  const dates = computeIntersection(allDates, submissions);

  return NextResponse.json({ dates });
}
