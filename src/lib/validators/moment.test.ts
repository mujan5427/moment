import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { createMomentSchema, isoDateString, submitAvailabilitySchema } from "./moment.ts";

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

  it("rejects calendar-impossible dates, blank ids, and blank timezones", () => {
    assert.equal(isoDateString.safeParse("2026-02-31").success, false);
    assert.equal(isoDateString.safeParse("2026-13-01").success, false);
    assert.equal(isoDateString.safeParse("2025-02-29").success, false);
    assert.equal(isoDateString.safeParse("2024-02-29").success, true);

    const blankId = submitAvailabilitySchema.safeParse({
      participant_id: "   ",
      display_name: "Ann",
      dates: ["2026-10-02"],
    });
    assert.equal(blankId.success, false);

    const blankZone = submitAvailabilitySchema.safeParse({
      display_name: "Ann",
      timezone: "  ",
      dates: ["2026-10-02"],
    });
    assert.equal(blankZone.success, false);
  });

  it("trims the display name and keeps duplicate dates for the server to collapse", () => {
    const result = submitAvailabilitySchema.safeParse({
      display_name: "  Ann  ",
      dates: ["2026-10-02", "2026-10-02"],
    });
    assert.equal(result.success, true);
    if (result.success) {
      assert.equal(result.data.display_name, "Ann");
      assert.deepEqual(result.data.dates, ["2026-10-02", "2026-10-02"]);
    }
  });
});

describe("createMomentSchema", () => {
  it("accepts a trimmed title and an inclusive range", () => {
    const result = createMomentSchema.safeParse({
      title: "  Team offsite  ",
      date_start: "2026-10-01",
      date_end: "2026-10-01",
    });
    assert.equal(result.success, true);
    if (result.success) assert.equal(result.data.title, "Team offsite");
  });

  it("rejects an empty title, a title over 200 characters, and an inverted range", () => {
    assert.equal(
      createMomentSchema.safeParse({
        title: "   ",
        date_start: "2026-10-01",
        date_end: "2026-10-07",
      }).success,
      false,
    );
    assert.equal(
      createMomentSchema.safeParse({
        title: "a".repeat(201),
        date_start: "2026-10-01",
        date_end: "2026-10-07",
      }).success,
      false,
    );
    const inverted = createMomentSchema.safeParse({
      title: "Offsite",
      date_start: "2026-10-07",
      date_end: "2026-10-01",
    });
    assert.equal(inverted.success, false);
    if (!inverted.success) {
      assert.equal(inverted.error.issues[0]?.message, "date_start must be on or before date_end");
    }
  });
});
