import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { createMomentSchema } from "./validators/moment.ts";
import { badRequest, conflict, notFound, validationError } from "./http.ts";

async function read(response: Response) {
  return { status: response.status, body: await response.json() };
}

describe("http error envelopes", () => {
  it("maps Zod issues onto a 400 invalid_request body", async () => {
    const parsed = createMomentSchema.safeParse({
      title: "  ",
      date_start: "2026-02-31",
      date_end: "2026-01-01",
    });
    assert.equal(parsed.success, false);
    if (parsed.success) return;

    const res = await read(validationError(parsed.error));
    assert.equal(res.status, 400);
    assert.equal(res.body.error, "invalid_request");
    assert.ok(Array.isArray(res.body.issues));
    assert.ok(res.body.issues.length >= 1);
    assert.equal(typeof res.body.issues[0].path, "string");
    assert.equal(typeof res.body.issues[0].message, "string");
  });

  it("returns a 400 message, a default 404, and a 409 with extra fields", async () => {
    const bad = await read(badRequest("request body must be valid JSON"));
    assert.equal(bad.status, 400);
    assert.deepEqual(bad.body, {
      error: "invalid_request",
      message: "request body must be valid JSON",
    });

    const missing = await read(notFound());
    assert.equal(missing.status, 404);
    assert.deepEqual(missing.body, { error: "not_found" });

    const named = await read(notFound("moment_not_found"));
    assert.equal(named.status, 404);
    assert.deepEqual(named.body, { error: "moment_not_found" });

    const clash = await read(
      conflict("display_name_taken", "name in use", { participant_id: "p1" }),
    );
    assert.equal(clash.status, 409);
    assert.deepEqual(clash.body, {
      error: "display_name_taken",
      message: "name in use",
      participant_id: "p1",
    });

    const plain = await read(conflict("display_name_taken", "name in use"));
    assert.deepEqual(plain.body, {
      error: "display_name_taken",
      message: "name in use",
    });
  });
});
