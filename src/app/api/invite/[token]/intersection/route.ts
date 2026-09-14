import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { eachDateInclusive, formatIsoDate } from "@/lib/dates";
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
      dateStart: true,
      dateEnd: true,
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

  const allDates = eachDateInclusive(moment.dateStart, moment.dateEnd).map(
    formatIsoDate,
  );

  const submissions = moment.participants.map((p) => ({
    displayName: p.displayName,
    dates: p.availability.map((a) => formatIsoDate(a.date)),
  }));

  const dates = computeIntersection(allDates, submissions);

  return NextResponse.json({ dates });
}
