import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  fromLocalYmd,
  multipleDatesToYmd,
  rangeToYmd,
  toggleIsoDate,
  toLocalYmd,
  ymdToDates,
  ymdToRange,
  type DatePickerSelection,
} from "./localYmd.ts";

describe("toLocalYmd / fromLocalYmd", () => {
  it("round-trips a calendar day through local year, month, and day", () => {
    const date = fromLocalYmd("2026-10-01");
    assert.equal(date.getFullYear(), 2026);
    assert.equal(date.getMonth(), 9);
    assert.equal(date.getDate(), 1);
    assert.equal(date.getHours(), 0);
    assert.equal(toLocalYmd(date), "2026-10-01");
  });

  it("pads single-digit months and days", () => {
    assert.equal(toLocalYmd(fromLocalYmd("2026-01-05")), "2026-01-05");
  });

  it("keeps late evening on the local calendar day", () => {
    const evening = new Date(2026, 9, 1, 23, 30, 0, 0);
    const morning = new Date(2026, 9, 1, 0, 30, 0, 0);
    assert.equal(toLocalYmd(evening), "2026-10-01");
    assert.equal(toLocalYmd(morning), "2026-10-01");
  });

  it("rejects strings that are not YYYY-MM-DD", () => {
    assert.throws(() => fromLocalYmd("2026-10-1"), /expected YYYY-MM-DD/);
    assert.throws(() => fromLocalYmd("10/01/2026"), /expected YYYY-MM-DD/);
  });
});

describe("multiple-mode value conversion", () => {
  it("maps Date values to sorted unique YYYY-MM-DD strings", () => {
    const selected: DatePickerSelection<"multiple"> = multipleDatesToYmd([
      fromLocalYmd("2026-10-03"),
      new Date(2026, 9, 1, 23, 30, 0, 0),
      fromLocalYmd("2026-10-01"),
      fromLocalYmd("2026-10-03"),
    ]);
    assert.deepEqual(selected, ["2026-10-01", "2026-10-03"]);
    assert.deepEqual(
      ymdToDates(selected).map(toLocalYmd),
      ["2026-10-01", "2026-10-03"],
    );
  });

  it("treats a missing selection as an empty list", () => {
    const selected: DatePickerSelection<"multiple"> = multipleDatesToYmd(undefined);
    assert.deepEqual(selected, []);
    assert.deepEqual(multipleDatesToYmd([]), []);
    assert.deepEqual(ymdToDates([]), []);
  });
});

describe("toggleIsoDate", () => {
  it("adds a day into sorted unique order", () => {
    assert.deepEqual(toggleIsoDate(["2026-10-03", "2026-10-01"], "2026-10-02"), [
      "2026-10-01",
      "2026-10-02",
      "2026-10-03",
    ]);
  });

  it("removes a selected day and leaves the rest in order", () => {
    assert.deepEqual(toggleIsoDate(["2026-10-01", "2026-10-02", "2026-10-04"], "2026-10-02"), [
      "2026-10-01",
      "2026-10-04",
    ]);
  });

  it("can empty the selection and does not mutate the previous list", () => {
    const current = ["2026-10-06"];
    assert.deepEqual(toggleIsoDate(current, "2026-10-06"), []);
    assert.deepEqual(current, ["2026-10-06"]);
  });

  it("chains two toggles of different days from the latest list", () => {
    const afterFirst = toggleIsoDate(["2026-10-03", "2026-10-04", "2026-10-05"], "2026-10-03");
    assert.deepEqual(toggleIsoDate(afterFirst, "2026-10-05"), ["2026-10-04"]);
  });
});

describe("range value conversion", () => {
  it("commits an ordered range and swaps inverted ends", () => {
    const ordered = rangeToYmd({
      from: fromLocalYmd("2026-10-01"),
      to: fromLocalYmd("2026-10-07"),
    });
    assert.deepEqual(ordered, { start: "2026-10-01", end: "2026-10-07" });
    const range: DatePickerSelection<"range"> = ordered!;
    assert.equal(toLocalYmd(ymdToRange(range).from), "2026-10-01");
    assert.equal(toLocalYmd(ymdToRange(range).to), "2026-10-07");

    const inverted = rangeToYmd({
      from: fromLocalYmd("2026-10-07"),
      to: fromLocalYmd("2026-10-01"),
    });
    assert.deepEqual(inverted, { start: "2026-10-01", end: "2026-10-07" });
    assert.equal(toLocalYmd(ymdToRange(inverted!).from), "2026-10-01");
    assert.equal(toLocalYmd(ymdToRange(inverted!).to), "2026-10-07");
  });

  it("does not commit a range until both ends exist", () => {
    assert.equal(rangeToYmd(undefined), undefined);
    assert.equal(rangeToYmd({}), undefined);
    assert.equal(rangeToYmd({ from: fromLocalYmd("2026-10-01") }), undefined);
    assert.equal(rangeToYmd({ to: fromLocalYmd("2026-10-07") }), undefined);
  });

  it("orders a stored range whose start is after its end", () => {
    const range = ymdToRange({ start: "2026-10-07", end: "2026-10-01" });
    assert.equal(toLocalYmd(range.from), "2026-10-01");
    assert.equal(toLocalYmd(range.to), "2026-10-07");
  });
});

describe("time zones", () => {
  it("does not shift the calendar day in Asia/Taipei or America/Los_Angeles", () => {
    const moduleUrl = new URL("./localYmd.ts", import.meta.url).href;
    const script = `
      import { fromLocalYmd, multipleDatesToYmd, rangeToYmd, toLocalYmd } from ${JSON.stringify(moduleUrl)};
      const midnight = fromLocalYmd("2026-10-01");
      const late = new Date(2026, 9, 1, 23, 30, 0, 0);
      const early = new Date(2026, 9, 1, 0, 30, 0, 0);
      const failures = [];
      if (toLocalYmd(midnight) !== "2026-10-01") failures.push("midnight " + toLocalYmd(midnight));
      if (toLocalYmd(late) !== "2026-10-01") failures.push("late " + toLocalYmd(late));
      if (toLocalYmd(early) !== "2026-10-01") failures.push("early " + toLocalYmd(early));
      if (toLocalYmd(fromLocalYmd("2026-01-01")) !== "2026-01-01") failures.push("new year");
      const multi = multipleDatesToYmd([late, early, fromLocalYmd("2026-10-07")]);
      if (multi.join(",") !== "2026-10-01,2026-10-07") failures.push("multi " + multi.join(","));
      const range = rangeToYmd({ from: early, to: fromLocalYmd("2026-10-07") });
      if (!range || range.start !== "2026-10-01" || range.end !== "2026-10-07") {
        failures.push("range " + JSON.stringify(range));
      }
      const utcMidnight = midnight.toISOString().slice(0, 10);
      const utcLate = late.toISOString().slice(0, 10);
      if (process.env.TZ === "Asia/Taipei" && utcMidnight !== "2026-09-30") {
        failures.push("expected Taipei midnight to be the previous UTC day, got " + utcMidnight);
      }
      if (process.env.TZ === "America/Los_Angeles" && utcLate !== "2026-10-02") {
        failures.push("expected Los Angeles late evening to be the next UTC day, got " + utcLate);
      }
      if (failures.length) {
        console.error(failures.join("\\n"));
        process.exit(1);
      }
    `;

    for (const tz of ["Asia/Taipei", "America/Los_Angeles"]) {
      const result = spawnSync(
        process.execPath,
        ["--experimental-strip-types", "--input-type=module", "-e", script],
        { env: { ...process.env, TZ: tz }, encoding: "utf8" },
      );
      assert.equal(
        result.status,
        0,
        `${tz}\n${result.stdout}\n${result.stderr}`,
      );
    }
  });
});
