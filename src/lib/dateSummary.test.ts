import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  formatDateRangeSummary,
  formatDayCount,
  formatLocalDay,
  formatMonthDay,
  formatRemoveDateLabel,
  formatSpecificDatesSummary,
} from "./dateSummary.ts";

describe("formatLocalDay", () => {
  it("formats English and Traditional Chinese calendar days", () => {
    assert.equal(formatLocalDay("2026-10-05", "en-us"), "Oct 5 (Mon)");
    assert.equal(formatLocalDay("2026-10-05", "en"), "Oct 5 (Mon)");
    assert.equal(formatLocalDay("2026-10-05", "zh-tw"), "10/5（一）");
    assert.equal(formatLocalDay("2026-10-12", "zh-TW"), "10/12（一）");
  });
});

describe("formatDateRangeSummary", () => {
  it("formats an inclusive English range", () => {
    assert.equal(
      formatDateRangeSummary({ start: "2026-10-05", end: "2026-10-12" }, "en-us"),
      "Oct 5 (Mon) – Oct 12 (Mon), 8 days",
    );
  });

  it("formats an inclusive Traditional Chinese range", () => {
    assert.equal(
      formatDateRangeSummary({ start: "2026-10-05", end: "2026-10-12" }, "zh-tw"),
      "10/5（一）– 10/12（一），共 8 天",
    );
  });

  it("uses a singular day count when the range is one day", () => {
    assert.equal(
      formatDateRangeSummary({ start: "2026-10-05", end: "2026-10-05" }, "en-us"),
      "Oct 5 (Mon), 1 day",
    );
    assert.equal(
      formatDateRangeSummary({ start: "2026-10-05", end: "2026-10-05" }, "zh-tw"),
      "10/5（一），共 1 天",
    );
  });

  it("shows only the start day while the end is not chosen", () => {
    assert.equal(
      formatDateRangeSummary({ start: "2026-10-05" }, "en-us"),
      "Oct 5 (Mon)",
    );
    assert.equal(
      formatDateRangeSummary({ start: "2026-10-05", end: "" }, "zh-tw"),
      "10/5（一）",
    );
  });

  it("orders an inverted range and counts across a month boundary", () => {
    assert.equal(
      formatDateRangeSummary({ start: "2026-11-02", end: "2026-10-30" }, "en-us"),
      "Oct 30 (Fri) – Nov 2 (Mon), 4 days",
    );
  });
});

describe("specific date labels", () => {
  it("formats the day count, chip date, and remove label", () => {
    assert.equal(formatDayCount(8, "zh-tw"), "共 8 天");
    assert.equal(formatDayCount(1, "en-us"), "1 day");
    assert.equal(formatDayCount(0, "en"), "0 days");
    assert.equal(formatMonthDay("2026-10-09", "zh-TW"), "10/9");
    assert.equal(formatMonthDay("2026-10-09", "en-us"), "Oct 9");
    assert.equal(formatRemoveDateLabel("2026-10-09", "zh-tw"), "移除 10/9");
    assert.equal(formatRemoveDateLabel("2026-10-09", "en-us"), "Remove Oct 9");
  });

  it("joins sorted specific dates and counts an empty list", () => {
    assert.equal(
      formatSpecificDatesSummary(["2026-10-12", "2026-10-05", "2026-10-05"], "zh-tw"),
      "10/5（一）、10/12（一），共 2 天",
    );
    assert.equal(
      formatSpecificDatesSummary(["2026-10-05"], "en-us"),
      "Oct 5 (Mon), 1 day",
    );
    assert.equal(formatSpecificDatesSummary([], "zh-tw"), "共 0 天");
    assert.equal(formatSpecificDatesSummary([], "en-us"), "0 days");
  });
});

describe("formatDateRangeSummary time zones", () => {
  it("keeps the local calendar day in Asia/Taipei", () => {
    const moduleUrl = new URL("./dateSummary.ts", import.meta.url).href;
    const script = `
      import { fromLocalYmd } from ${JSON.stringify(new URL("./localYmd.ts", import.meta.url).href)};
      import { formatDateRangeSummary, formatLocalDay } from ${JSON.stringify(moduleUrl)};
      const midnight = fromLocalYmd("2026-10-05");
      const utcDay = midnight.toISOString().slice(0, 10);
      if (utcDay !== "2026-10-04") {
        console.error("expected Taipei midnight to be the previous UTC day, got " + utcDay);
        process.exit(1);
      }
      const day = formatLocalDay("2026-10-05", "en-us");
      if (day !== "Oct 5 (Mon)") {
        console.error("day shifted: " + day);
        process.exit(1);
      }
      const summary = formatDateRangeSummary(
        { start: "2026-10-05", end: "2026-10-12" },
        "zh-tw",
      );
      if (summary !== "10/5（一）– 10/12（一），共 8 天") {
        console.error("summary shifted: " + summary);
        process.exit(1);
      }
    `;
    const result = spawnSync(
      process.execPath,
      ["--experimental-strip-types", "--input-type=module", "-e", script],
      { env: { ...process.env, TZ: "Asia/Taipei" }, encoding: "utf8" },
    );
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  });
});
