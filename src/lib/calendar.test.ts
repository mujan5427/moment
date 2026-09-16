import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { formatLongDate, formatShortDate, monthLabel, weekdayLabels } from "./calendar.ts";

describe("calendar locale labels", () => {
  it("returns Sunday-first weekday labels for en-us and zh-tw", () => {
    const en = weekdayLabels("en-us");
    const zh = weekdayLabels("zh-tw");
    assert.equal(en.length, 7);
    assert.equal(zh.length, 7);
    assert.match(en[0], /Sun/i);
    assert.match(en[1], /Mon/i);
    assert.notEqual(zh[0], en[0]);
  });

  it("formats month and dates for the active locale", () => {
    const enMonth = monthLabel(2026, 9, "en-us");
    const zhMonth = monthLabel(2026, 9, "zh-tw");
    assert.match(enMonth, /September/);
    assert.match(enMonth, /2026/);
    assert.notEqual(zhMonth, enMonth);
    assert.match(zhMonth, /2026/);

    const enShort = formatShortDate("2026-09-14", "en-us");
    const zhShort = formatShortDate("2026-09-14", "zh-tw");
    assert.notEqual(enShort, zhShort);
    assert.match(formatLongDate("2026-09-14", "en-us"), /2026/);
  });
});
