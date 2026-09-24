import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { computeIntersection } from "./intersection.ts";

describe("computeIntersection", () => {
  it("returns every date with zeroed counts when there are no submissions", () => {
    const result = computeIntersection(["2026-09-14", "2026-09-15"], []);

    assert.deepEqual(result, [
      {
        date: "2026-09-14",
        count: 0,
        total: 0,
        isUnanimous: false,
        voters: [],
        nonVoters: [],
      },
      {
        date: "2026-09-15",
        count: 0,
        total: 0,
        isUnanimous: false,
        voters: [],
        nonVoters: [],
      },
    ]);
  });

  it("marks a date unanimous only when every submitted participant selected it", () => {
    const result = computeIntersection(
      ["2026-09-14", "2026-09-15", "2026-09-16"],
      [
        { displayName: "Ann", dates: ["2026-09-14", "2026-09-15"] },
        { displayName: "Bo", dates: ["2026-09-15"] },
        { displayName: "Cy", dates: ["2026-09-15", "2026-09-16"] },
      ],
    );

    const byDate = new Map(result.map((d) => [d.date, d]));

    assert.equal(byDate.get("2026-09-14")!.count, 1);
    assert.equal(byDate.get("2026-09-14")!.total, 3);
    assert.equal(byDate.get("2026-09-14")!.isUnanimous, false);
    assert.deepEqual(byDate.get("2026-09-14")!.voters, ["Ann"]);
    assert.deepEqual(byDate.get("2026-09-14")!.nonVoters, ["Bo", "Cy"]);

    assert.equal(byDate.get("2026-09-15")!.count, 3);
    assert.equal(byDate.get("2026-09-15")!.isUnanimous, true);
    assert.deepEqual(byDate.get("2026-09-15")!.voters, ["Ann", "Bo", "Cy"]);
    assert.deepEqual(byDate.get("2026-09-15")!.nonVoters, []);

    assert.equal(byDate.get("2026-09-16")!.count, 1);
    assert.equal(byDate.get("2026-09-16")!.isUnanimous, false);
    assert.deepEqual(byDate.get("2026-09-16")!.voters, ["Cy"]);
    assert.deepEqual(byDate.get("2026-09-16")!.nonVoters, ["Ann", "Bo"]);
  });

  it("counts a duplicated date once for that participant", () => {
    const result = computeIntersection(
      ["2026-10-02"],
      [{ displayName: "Ann", dates: ["2026-10-02", "2026-10-02"] }],
    );
    assert.equal(result[0]?.count, 1);
    assert.equal(result[0]?.isUnanimous, true);
    assert.deepEqual(result[0]?.voters, ["Ann"]);
  });

  it("returns an empty list when the calendar itself is empty", () => {
    assert.deepEqual(
      computeIntersection([], [{ displayName: "Ann", dates: ["2026-10-02"] }]),
      [],
    );
  });

  it("preserves the order of the provided calendar dates", () => {
    const dates = ["2026-01-03", "2026-01-01", "2026-01-02"];
    const result = computeIntersection(dates, [
      { displayName: "Ann", dates: ["2026-01-02"] },
    ]);

    assert.deepEqual(
      result.map((d) => d.date),
      dates,
    );
  });
});
