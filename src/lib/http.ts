import { ZodError } from "zod";

// Consistent JSON shape for validation and lookup errors.
// Uses the standard `Response` so route handlers and unit tests share one
// implementation (NextResponse.json is the same envelope).
export function validationError(error: ZodError) {
  return Response.json(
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
  return Response.json({ error: "invalid_request", message }, { status: 400 });
}

export function notFound(message = "not_found") {
  return Response.json({ error: message }, { status: 404 });
}

// 409 helper. Callers pass a stable `error` code plus a human-readable
// `message`; extra fields (e.g. the id of the conflicting row) can be
// merged via `extra`.
export function conflict(
  error: string,
  message: string,
  extra?: Record<string, unknown>,
) {
  return Response.json({ error, message, ...extra }, { status: 409 });
}
