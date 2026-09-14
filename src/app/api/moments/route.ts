import { NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { ZodError } from "zod";
import { prisma } from "@/lib/prisma";
import { createMomentInputSchema } from "@/lib/schemas";
import { dateToIso, isoToDate } from "@/lib/serialize";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createMomentInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 },
    );
  }

  try {
    const moment = await prisma.moment.create({
      data: {
        title: parsed.data.title,
        dateStart: isoToDate(parsed.data.dateStart),
        dateEnd: isoToDate(parsed.data.dateEnd),
        inviteToken: nanoid(21),
      },
    });
    return NextResponse.json(
      {
        id: moment.id,
        title: moment.title,
        dateStart: dateToIso(moment.dateStart),
        dateEnd: dateToIso(moment.dateEnd),
        token: moment.inviteToken,
        createdAt: moment.createdAt.toISOString(),
      },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json({ error: err.issues[0]?.message }, { status: 400 });
    }
    console.error("[POST /api/moments]", err);
    return NextResponse.json({ error: "Failed to create moment" }, { status: 500 });
  }
}
