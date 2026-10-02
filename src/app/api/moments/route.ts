import { NextResponse } from "next/server";
import { nanoid } from "nanoid";

import { prisma } from "@/lib/prisma";
import { publicEnv } from "@/lib/env";
import { parseIsoDate } from "@/lib/dates";
import { createMomentSchema } from "@/lib/validators/moment";
import { badRequest, validationError } from "@/lib/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return badRequest("request body must be valid JSON");
  }

  const parsed = createMomentSchema.safeParse(json);
  if (!parsed.success) {
    return validationError(parsed.error);
  }

  const { title, date_mode, date_start, date_end, dates } = parsed.data;

  // 21 chars of nanoid alphabet gives ~149 bits of entropy, which is
  // comfortably unguessable for a shared invite link.
  const inviteToken = nanoid(21);

  const moment = await prisma.moment.create({
    data: {
      title,
      dateMode: date_mode,
      dateStart: parseIsoDate(date_start),
      dateEnd: parseIsoDate(date_end),
      inviteToken,
      ...(date_mode === "dates"
        ? {
            candidateDates: {
              create: (dates ?? []).map((date) => ({ date: parseIsoDate(date) })),
            },
          }
        : {}),
    },
    select: { id: true, inviteToken: true },
  });

  const inviteUrl = `${publicEnv.appUrl.replace(/\/$/u, "")}/m/${moment.inviteToken}`;

  return NextResponse.json(
    {
      id: moment.id,
      invite_token: moment.inviteToken,
      invite_url: inviteUrl,
    },
    { status: 201 },
  );
}
