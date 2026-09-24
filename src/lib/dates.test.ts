import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  eachDateInclusive,
  formatIsoDate,
  isDateInRange,
  parseIsoDate,
} from "./dates.ts";

describe("parseIsoDate / formatIsoDate", () => {
  it("round-trips a calendar day through UTC midnight", () => {
    const date = parseIsoDate("2026-01-05");
    assert.equal(date.toISOString(), "2026-01-05T00:00:00.000Z");
    assert.equal(formatIsoDate(date), "2026-01-05");
  });

  it("pads single-digit months and days", () => {
    assert.equal(formatIsoDate(parseIsoDate("2024-02-03")), "2024-02-03");
  });
});

describe("eachDateInclusive", () => {
  it("includes both endpoints and crosses a month boundary", () => {
    const dates = eachDateInclusive(
      parseIsoDate("2026-01-30"),
      parseIsoDate("2026-02-02"),
    );
    assert.deepEqual(dates.map(formatIsoDate), [
      "2026-01-30",
      "2026-01-31",
      "2026-02-01",
      "2026-02-02",
    ]);
  });

  it("returns the single day when start and end are the same", () => {
    const dates = eachDateInclusive(
      parseIsoDate("2026-10-01"),
      parseIsoDate("2026-10-01"),
    );
    assert.deepEqual(dates.map(formatIsoDate), ["2026-10-01"]);
  });

  it("returns an empty list when start is after end", () => {
    const dates = eachDateInclusive(
      parseIsoDate("2026-10-05"),
      parseIsoDate("2026-10-01"),
    );
    assert.deepEqual(dates, []);
  });
});

describe("isDateInRange", () => {
  const start = parseIsoDate("2026-10-01");
  const end = parseIsoDate("2026-10-07");

  it("accepts the endpoints and a day inside the range", () => {
    assert.equal(isDateInRange(start, start, end), true);
    assert.equal(isDateInRange(end, start, end), true);
    assert.equal(isDateInRange(parseIsoDate("2026-10-03"), start, end), true);
  });

  it("rejects the day before the start and the day after the end", () => {
    assert.equal(isDateInRange(parseIsoDate("2026-09-30"), start, end), false);
    assert.equal(isDateInRange(parseIsoDate("2026-10-08"), start, end), false);
  });
});
