import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  NON_CANDIDATE_DATE_MESSAGE,
  OUT_OF_RANGE_DATE_MESSAGE,
  availabilityRejectionMessage,
  calendarDatesForMoment,
  candidateDatesForResponse,
  eachDateInclusive,
  ensureWithinMomentDateLimits,
  formatIsoDate,
  inclusiveDayCount,
  isDateInRange,
  normalizeIsoDates,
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

describe("normalizeIsoDates / inclusiveDayCount", () => {
  it("dedupes and sorts calendar dates", () => {
    assert.deepEqual(normalizeIsoDates(["2026-10-09", "2026-10-02", "2026-10-02"]), [
      "2026-10-02",
      "2026-10-09",
    ]);
  });

  it("counts an inclusive span, a single day, and an inverted span", () => {
    assert.equal(inclusiveDayCount("2026-10-01", "2026-10-07"), 7);
    assert.equal(inclusiveDayCount("2026-10-01", "2026-10-01"), 1);
    assert.equal(inclusiveDayCount("2024-01-01", "2024-12-31"), 366);
    assert.equal(inclusiveDayCount("2026-10-07", "2026-10-01"), 0);
  });
});

describe("ensureWithinMomentDateLimits", () => {
  it("accepts a long span and a sparse count because range mode has no maximum", () => {
    assert.doesNotThrow(() => ensureWithinMomentDateLimits(366, 366));
    assert.doesNotThrow(() => ensureWithinMomentDateLimits(366, 2));
    assert.doesNotThrow(() => ensureWithinMomentDateLimits(1, 1));
  });

  it("rejects a non-positive span or count", () => {
    assert.throws(() => ensureWithinMomentDateLimits(0, 1), /at least 1/);
    assert.throws(() => ensureWithinMomentDateLimits(3, 0), /at least 1/);
  });
});

describe("candidateDatesForResponse / calendarDatesForMoment", () => {
  const bounds = {
    dateStart: parseIsoDate("2026-10-01"),
    dateEnd: parseIsoDate("2026-10-05"),
  };

  it("returns null for range mode and does not expand the span", () => {
    assert.equal(candidateDatesForResponse("range", ["2026-10-01"]), null);
    assert.equal(candidateDatesForResponse("range", []), null);
  });

  it("returns sorted candidates for dates mode", () => {
    assert.deepEqual(
      candidateDatesForResponse("dates", ["2026-10-09", "2026-10-02", "2026-10-02"]),
      ["2026-10-02", "2026-10-09"],
    );
  });

  it("expands a range and scores only candidates in dates mode", () => {
    assert.deepEqual(
      calendarDatesForMoment({
        dateMode: "range",
        ...bounds,
        candidateDates: ["2026-10-02"],
      }),
      ["2026-10-01", "2026-10-02", "2026-10-03", "2026-10-04", "2026-10-05"],
    );
    assert.deepEqual(
      calendarDatesForMoment({
        dateMode: "dates",
        ...bounds,
        candidateDates: ["2026-10-05", "2026-10-01", "2026-10-01"],
      }),
      ["2026-10-01", "2026-10-05"],
    );
  });
});

describe("availabilityRejectionMessage", () => {
  const bounds = {
    dateStart: parseIsoDate("2026-10-01"),
    dateEnd: parseIsoDate("2026-10-07"),
    candidateDates: ["2026-10-01", "2026-10-03"],
  };

  it("keeps range checks on the inclusive span and ignores the candidate list", () => {
    assert.equal(
      availabilityRejectionMessage({
        dateMode: "range",
        submitted: ["2026-10-01", "2026-10-07", "2026-10-02"],
        ...bounds,
      }),
      null,
    );
    assert.equal(
      availabilityRejectionMessage({
        dateMode: "range",
        submitted: ["2026-10-08"],
        ...bounds,
        candidateDates: ["2026-10-08"],
      }),
      OUT_OF_RANGE_DATE_MESSAGE,
    );
  });

  it("rejects any submitted date that is not a candidate", () => {
    assert.equal(
      availabilityRejectionMessage({
        dateMode: "dates",
        submitted: ["2026-10-01", "2026-10-01"],
        ...bounds,
      }),
      null,
    );
    assert.equal(
      availabilityRejectionMessage({
        dateMode: "dates",
        submitted: ["2026-10-01", "2026-10-02"],
        ...bounds,
      }),
      NON_CANDIDATE_DATE_MESSAGE,
    );
    assert.equal(
      availabilityRejectionMessage({
        dateMode: "dates",
        submitted: ["2026-12-01"],
        ...bounds,
      }),
      NON_CANDIDATE_DATE_MESSAGE,
    );
  });
});
