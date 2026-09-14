import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { formatIsoDate } from "@/lib/dates";
import { notFound } from "@/lib/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ token: string }>;
};

export async function GET(_request: Request, ctx: RouteContext) {
  const { token } = await ctx.params;

  const moment = await prisma.moment.findUnique({
    where: { inviteToken: token },
    select: { id: true, title: true, dateStart: true, dateEnd: true },
  });

  if (!moment) {
    return notFound("moment_not_found");
  }

  return NextResponse.json({
    id: moment.id,
    title: moment.title,
    date_start: formatIsoDate(moment.dateStart),
    date_end: formatIsoDate(moment.dateEnd),
  });
}
