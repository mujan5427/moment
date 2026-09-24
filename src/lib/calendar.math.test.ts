import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  addDaysIso,
  addMonths,
  compareIso,
  firstOfMonth,
  formatLongDate,
  formatShortDate,
  isBetweenIso,
  isIsoDate,
  isoToUtcDate,
  lastOfMonth,
  monthGrid,
  monthLabel,
  monthOf,
  pad2,
  parseIsoDate,
  rangeIso,
  todayIso,
  toIsoDate,
  utcDateToIso,
  weekdayLabels,
} from "./calendar.ts";

describe("calendar date math", () => {
  it("rejects non-ISO values and accepts YYYY-MM-DD", () => {
    assert.equal(isIsoDate("2026-10-01"), true);
    assert.equal(isIsoDate("2026/10/01"), false);
    assert.equal(isIsoDate(20261001), false);
    assert.equal(isIsoDate(null), false);
  });

  it("pads numbers below 10 and leaves larger numbers", () => {
    assert.equal(pad2(0), "00");
    assert.equal(pad2(9), "09");
    assert.equal(pad2(10), "10");
    assert.equal(pad2(12), "12");
  });

  it("builds and parses ISO dates in UTC", () => {
    assert.equal(toIsoDate(2026, 1, 5), "2026-01-05");
    assert.deepEqual(parseIsoDate("2026-01-05"), { y: 2026, m1: 1, d: 5 });
    const utc = isoToUtcDate("2026-01-05");
    assert.equal(utc.toISOString(), "2026-01-05T00:00:00.000Z");
    assert.equal(utcDateToIso(utc), "2026-01-05");
  });

  it("adds days across month and year boundaries", () => {
    assert.equal(addDaysIso("2026-01-31", 1), "2026-02-01");
    assert.equal(addDaysIso("2026-01-01", -1), "2025-12-31");
  });

  it("compares and tests inclusive ranges", () => {
    assert.equal(compareIso("2026-01-01", "2026-01-02"), -1);
    assert.equal(compareIso("2026-01-02", "2026-01-01"), 1);
    assert.equal(compareIso("2026-01-02", "2026-01-02"), 0);
    assert.equal(isBetweenIso("2026-10-01", "2026-10-01", "2026-10-07"), true);
    assert.equal(isBetweenIso("2026-10-07", "2026-10-01", "2026-10-07"), true);
    assert.equal(isBetweenIso("2026-09-30", "2026-10-01", "2026-10-07"), false);
    assert.equal(isBetweenIso("2026-10-08", "2026-10-01", "2026-10-07"), false);
  });

  it("enumerates an inclusive range and returns nothing when start is after end", () => {
    assert.deepEqual(rangeIso("2026-01-30", "2026-02-01"), [
      "2026-01-30",
      "2026-01-31",
      "2026-02-01",
    ]);
    assert.deepEqual(rangeIso("2026-10-01", "2026-10-01"), ["2026-10-01"]);
    assert.deepEqual(rangeIso("2026-10-05", "2026-10-01"), []);
  });

  it("reports the local calendar day as today", () => {
    const now = new Date();
    const expected = toIsoDate(
      now.getFullYear(),
      now.getMonth() + 1,
      now.getDate(),
    );
    assert.equal(todayIso(), expected);
  });

  it("finds month bounds, including a leap-year February", () => {
    assert.deepEqual(monthOf("2026-09-14"), { year: 2026, month1: 9 });
    assert.equal(firstOfMonth(2026, 9), "2026-09-01");
    assert.equal(lastOfMonth(2026, 2), "2026-02-28");
    assert.equal(lastOfMonth(2024, 2), "2024-02-29");
    assert.equal(lastOfMonth(2026, 12), "2026-12-31");
  });

  it("adds months across years in both directions", () => {
    assert.deepEqual(addMonths(2026, 12, 1), { year: 2027, month1: 1 });
    assert.deepEqual(addMonths(2026, 1, -1), { year: 2025, month1: 12 });
    assert.deepEqual(addMonths(2026, 1, -13), { year: 2024, month1: 12 });
  });
});

describe("monthGrid", () => {
  it("starts on Sunday by default and marks only the target month", () => {
    // 2026-10-01 is a Thursday.
    const cells = monthGrid(2026, 10, 0);
    assert.equal(cells.length, 42);
    assert.equal(cells[0].iso, "2026-09-27");
    assert.equal(cells[0].inMonth, false);
    assert.equal(cells[4].iso, "2026-10-01");
    assert.equal(cells[4].day, 1);
    assert.equal(cells[4].inMonth, true);
    assert.equal(cells.filter((cell) => cell.inMonth).length, 31);
  });

  it("starts on Monday when weekStartsOn is 1", () => {
    const cells = monthGrid(2026, 10, 1);
    assert.equal(cells[0].iso, "2026-09-28");
    assert.equal(cells[3].iso, "2026-10-01");
  });

  it("has no leading offset when the first day is the week start", () => {
    // 2026-02-01 is a Sunday.
    const cells = monthGrid(2026, 2, 0);
    assert.equal(cells[0].iso, "2026-02-01");
    assert.equal(cells[0].inMonth, true);
  });
});

describe("calendar locale fallback", () => {
  it("uses en-US labels for an unknown locale", () => {
    const unknown = weekdayLabels("fr");
    const en = weekdayLabels("en-us");
    assert.deepEqual(unknown, en);
    assert.equal(monthLabel(2026, 9, "fr"), monthLabel(2026, 9, "en-us"));
    assert.match(formatShortDate("2026-09-14", "fr"), /Sep/);
    assert.match(formatLongDate("2026-09-14", "zh-tw"), /2026/);
  });
});
