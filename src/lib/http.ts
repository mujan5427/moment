import { NextResponse } from "next/server";
import { ZodError } from "zod";

// Consistent JSON shape for validation and lookup errors.
export function validationError(error: ZodError) {
  return NextResponse.json(
    {
      error: "invalid_request",
      issues: error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    },
    { status: 400 },
  );
}

export function badRequest(message: string) {
  return NextResponse.json({ error: "invalid_request", message }, { status: 400 });
}

export function notFound(message = "not_found") {
  return NextResponse.json({ error: message }, { status: 404 });
}
