import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { submitAvailabilitySchema } from "./moment.ts";

describe("submitAvailabilitySchema", () => {
  it("accepts a body without participant_id (first-time submission)", () => {
    const result = submitAvailabilitySchema.safeParse({
      display_name: "Ann",
      dates: ["2026-10-02", "2026-10-03"],
    });
    assert.equal(result.success, true);
    if (result.success) {
      assert.equal(result.data.participant_id, undefined);
      assert.equal(result.data.display_name, "Ann");
      assert.deepEqual(result.data.dates, ["2026-10-02", "2026-10-03"]);
    }
  });

  it("accepts a body with participant_id (edit)", () => {
    const result = submitAvailabilitySchema.safeParse({
      participant_id: "clxabc",
      display_name: "Ann",
      timezone: "Asia/Taipei",
      dates: ["2026-10-02"],
    });
    assert.equal(result.success, true);
    if (result.success) {
      assert.equal(result.data.participant_id, "clxabc");
      assert.equal(result.data.timezone, "Asia/Taipei");
    }
  });

  it("rejects an empty display_name", () => {
    const result = submitAvailabilitySchema.safeParse({
      display_name: "   ",
      dates: ["2026-10-02"],
    });
    assert.equal(result.success, false);
  });

  it("rejects an empty dates array", () => {
    const result = submitAvailabilitySchema.safeParse({
      display_name: "Ann",
      dates: [],
    });
    assert.equal(result.success, false);
  });

  it("rejects malformed date strings", () => {
    const result = submitAvailabilitySchema.safeParse({
      display_name: "Ann",
      dates: ["2026/10/02"],
    });
    assert.equal(result.success, false);
  });
});
