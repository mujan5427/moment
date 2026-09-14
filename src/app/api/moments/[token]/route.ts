import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { dateToIso } from "@/lib/serialize";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const moment = await prisma.moment.findUnique({
    where: { inviteToken: token },
  });
  if (!moment) {
    return NextResponse.json({ error: "Moment not found" }, { status: 404 });
  }
  return NextResponse.json({
    id: moment.id,
    title: moment.title,
    dateStart: dateToIso(moment.dateStart),
    dateEnd: dateToIso(moment.dateEnd),
    token: moment.inviteToken,
    createdAt: moment.createdAt.toISOString(),
  });
}
