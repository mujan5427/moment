import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createTranslator } from "use-intl/core";

import {
  CANDIDATE_ENDPOINT_CLASS,
  CANDIDATE_RANGE_SEPARATOR,
  candidateDateSpanParts,
  formatCandidateDateSpan,
  formatDateRangeSummary,
  formatDayCount,
  formatLocalDay,
  formatMonthDay,
  formatRemoveDateLabel,
  formatSpecificDatesSummary,
} from "./dateSummary.ts";

type AppLocale = "en-us" | "zh-tw";

const TODAY_2026 = new Date(2026, 9, 2);
const TODAY_2027 = new Date(2027, 5, 1);

function datesSummary(
  locale: AppLocale,
  dates: readonly string[],
  today: Date,
): string {
  const messages = JSON.parse(
    readFileSync(new URL(`../../messages/${locale}.json`, import.meta.url), "utf8"),
  );
  const t = createTranslator({
    locale,
    messages,
    namespace: "moment",
  });
  return t("datesSummary", {
    count: new Set(dates).size,
    span: formatCandidateDateSpan(dates, locale, today),
  });
}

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

describe("dates-mode subtitle", () => {
  const sameMonth = [
    "2026-10-12",
    "2026-10-05",
    "2026-10-08",
    "2026-10-06",
    "2026-10-11",
    "2026-10-09",
  ];
  const spanningMonths = [
    "2026-11-03",
    "2026-10-28",
    "2026-10-30",
    "2026-11-01",
    "2026-10-31",
    "2026-11-02",
  ];
  const spanningYears = [
    "2027-01-03",
    "2026-12-28",
    "2026-12-31",
    "2027-01-01",
    "2026-12-30",
    "2027-01-02",
  ];

  it("formats several days in the same month", () => {
    assert.equal(
      datesSummary("zh-tw", sameMonth, TODAY_2026),
      "6 個候選日・10/5\u00A0– 10/12",
    );
    assert.equal(
      datesSummary("en-us", sameMonth, TODAY_2026),
      "6 candidate days · Oct 5\u00A0– Oct 12",
    );
  });

  it("formats a span across months in the current year", () => {
    assert.equal(
      datesSummary("zh-tw", spanningMonths, TODAY_2026),
      "6 個候選日・10/28\u00A0– 11/3",
    );
    assert.equal(
      datesSummary("en-us", spanningMonths, TODAY_2026),
      "6 candidate days · Oct 28\u00A0– Nov 3",
    );
  });

  it("formats a span across years with a year on both ends", () => {
    assert.equal(
      datesSummary("zh-tw", spanningYears, TODAY_2026),
      "6 個候選日・2026/12/28\u00A0– 2027/1/3",
    );
    assert.equal(
      datesSummary("en-us", spanningYears, TODAY_2026),
      "6 candidate days · Dec 28, 2026\u00A0– Jan 3, 2027",
    );
  });

  it("formats a single day in the current year with a weekday", () => {
    assert.equal(
      datesSummary("zh-tw", ["2026-10-05"], TODAY_2026),
      "1 個候選日・10/5（一）",
    );
    assert.equal(
      datesSummary("en-us", ["2026-10-05"], TODAY_2026),
      "1 candidate day · Mon, Oct 5",
    );
  });

  it("formats a single day outside the current year with a weekday and year", () => {
    assert.equal(
      datesSummary("zh-tw", ["2027-01-05"], TODAY_2026),
      "1 個候選日・2027/1/5（二）",
    );
    assert.equal(
      datesSummary("en-us", ["2027-01-05"], TODAY_2026),
      "1 candidate day · Tue, Jan 5, 2027",
    );
  });

  it("shows years on both ends when any day is outside today's year", () => {
    const nextYear = ["2027-01-12", "2027-01-05"];
    assert.equal(
      formatCandidateDateSpan(nextYear, "zh-tw", TODAY_2026),
      "2027/1/5\u00A0– 2027/1/12",
    );
    assert.equal(
      formatCandidateDateSpan(nextYear, "en-us", TODAY_2026),
      "Jan 5, 2027\u00A0– Jan 12, 2027",
    );
    assert.equal(
      formatCandidateDateSpan(spanningYears, "en-us", TODAY_2027),
      "Dec 28, 2026\u00A0– Jan 3, 2027",
    );
    assert.equal(
      formatCandidateDateSpan(["2027-01-05"], "zh-TW", TODAY_2027),
      "1/5（二）",
    );
    assert.equal(
      formatCandidateDateSpan(["2027-01-05"], "en", TODAY_2027),
      "Tue, Jan 5",
    );
  });

  it("ignores duplicate days and an empty list", () => {
    assert.equal(formatCandidateDateSpan([], "en-us", TODAY_2026), "");
    assert.equal(
      formatCandidateDateSpan(
        ["2026-10-12", "2026-10-05", "2026-10-05"],
        "zh-tw",
        TODAY_2026,
      ),
      "10/5\u00A0– 10/12",
    );
  });

  it("keeps the en dash from starting a wrapped line", () => {
    for (const locale of ["zh-tw", "en-us"] as const) {
      const parts = candidateDateSpanParts(spanningYears, locale, TODAY_2026);
      const span = formatCandidateDateSpan(spanningYears, locale, TODAY_2026);
      assert.equal(parts.endpointClassName, "whitespace-nowrap");
      assert.equal(parts.endpointClassName, CANDIDATE_ENDPOINT_CLASS);
      assert.equal(parts.separator, CANDIDATE_RANGE_SEPARATOR);
      assert.equal(parts.separator, "\u00A0– ");
      assert.equal(parts.separator.charCodeAt(0), 0x00a0);
      assert.equal(parts.separator.charCodeAt(1), 0x2013);
      assert.equal(parts.separator.charCodeAt(2), 0x0020);
      assert.equal(`${parts.start}${parts.separator}${parts.end}`, span);
      assert.ok(parts.end);
      const dash = span.indexOf("–");
      assert.equal(span.charCodeAt(dash - 1), 0x00a0);
      assert.equal(span.charCodeAt(dash + 1), 0x0020);
    }
    const en = candidateDateSpanParts(spanningYears, "en-us", TODAY_2026);
    const zh = candidateDateSpanParts(spanningYears, "zh-tw", TODAY_2026);
    assert.equal(en.start, "Dec 28, 2026");
    assert.equal(en.end, "Jan 3, 2027");
    assert.equal(zh.start, "2026/12/28");
    assert.equal(zh.end, "2027/1/3");
    const single = candidateDateSpanParts(["2026-10-05"], "en-us", TODAY_2026);
    assert.equal(single.endpointClassName, "whitespace-nowrap");
    assert.equal(single.end, undefined);

    for (const locale of ["zh-tw", "en-us"] as const) {
      const messages = JSON.parse(
        readFileSync(new URL(`../../messages/${locale}.json`, import.meta.url), "utf8"),
      );
      const t = createTranslator({ locale, messages, namespace: "moment" });
      const span = formatCandidateDateSpan(spanningYears, locale, TODAY_2026);
      assert.equal(
        t("datesSummary", { count: spanningYears.length, span: "" }) + span,
        t("datesSummary", { count: spanningYears.length, span }),
      );
    }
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
