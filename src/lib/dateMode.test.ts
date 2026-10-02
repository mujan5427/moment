import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { datesToRange, expandRangeToDates } from "./dateMode.ts";

describe("expandRangeToDates", () => {
  it("lists every day in an inclusive range", () => {
    assert.deepEqual(expandRangeToDates("2026-10-05", "2026-10-12"), [
      "2026-10-05",
      "2026-10-06",
      "2026-10-07",
      "2026-10-08",
      "2026-10-09",
      "2026-10-10",
      "2026-10-11",
      "2026-10-12",
    ]);
  });

  it("returns one day when the ends match and orders an inverted range", () => {
    assert.deepEqual(expandRangeToDates("2026-10-05", "2026-10-05"), ["2026-10-05"]);
    assert.deepEqual(expandRangeToDates("2026-10-07", "2026-10-05"), [
      "2026-10-05",
      "2026-10-06",
      "2026-10-07",
    ]);
  });

  it("crosses a month boundary", () => {
    assert.deepEqual(expandRangeToDates("2026-10-30", "2026-11-02"), [
      "2026-10-30",
      "2026-10-31",
      "2026-11-01",
      "2026-11-02",
    ]);
  });
});

describe("datesToRange", () => {
  it("uses the earliest and latest day, ignoring duplicates", () => {
    assert.deepEqual(
      datesToRange(["2026-10-09", "2026-10-05", "2026-10-12", "2026-10-09"]),
      { start: "2026-10-05", end: "2026-10-12" },
    );
  });

  it("returns a one-day range and null for an empty list", () => {
    assert.deepEqual(datesToRange(["2026-10-09"]), {
      start: "2026-10-09",
      end: "2026-10-09",
    });
    assert.equal(datesToRange([]), null);
  });
});

describe("time zones", () => {
  it("does not shift expanded days in Asia/Taipei or across a US DST change", () => {
    const moduleUrl = new URL("./dateMode.ts", import.meta.url).href;
    const localYmd = new URL("./localYmd.ts", import.meta.url).href;
    const script = `
      import { expandRangeToDates, datesToRange } from ${JSON.stringify(moduleUrl)};
      import { fromLocalYmd } from ${JSON.stringify(localYmd)};
      const failures = [];
      const october = expandRangeToDates("2026-10-05", "2026-10-12");
      if (october.length !== 8 || october[0] !== "2026-10-05" || october[7] !== "2026-10-12") {
        failures.push("october " + october.join(","));
      }
      const midnight = fromLocalYmd("2026-10-05");
      const utcDay = midnight.toISOString().slice(0, 10);
      if (process.env.TZ === "Asia/Taipei" && utcDay !== "2026-10-04") {
        failures.push("expected Taipei midnight to be the previous UTC day, got " + utcDay);
      }
      if (process.env.TZ === "Asia/Taipei" && october.includes(utcDay)) {
        failures.push("expanded list followed the UTC day " + utcDay);
      }
      const dst = expandRangeToDates("2026-03-07", "2026-03-09");
      if (dst.join(",") !== "2026-03-07,2026-03-08,2026-03-09") {
        failures.push("dst " + dst.join(","));
      }
      const span = datesToRange(october);
      if (!span || span.start !== "2026-10-05" || span.end !== "2026-10-12") {
        failures.push("span " + JSON.stringify(span));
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
      assert.equal(result.status, 0, `${tz}\n${result.stdout}\n${result.stderr}`);
    }
  });
});
