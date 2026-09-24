import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  clearLocalParticipant,
  getLocalParticipant,
  setLocalParticipant,
} from "./localParticipant.ts";

const memory = new Map<string, string>();

function installStorage() {
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => memory.get(key) ?? null,
        setItem: (key: string, value: string) => {
          memory.set(key, value);
        },
      },
    },
  });
}

afterEach(() => {
  memory.clear();
  delete (globalThis as { window?: unknown }).window;
});

describe("local participant storage", () => {
  it("returns null when window is unavailable", () => {
    assert.equal(getLocalParticipant("tok"), null);
    setLocalParticipant("tok", {
      participantId: "p",
      displayName: "Ada",
      dates: ["2026-10-02"],
    });
    clearLocalParticipant("tok");
    assert.equal(getLocalParticipant("tok"), null);
  });

  it("round-trips a participant and clears one token without touching others", () => {
    installStorage();
    setLocalParticipant("a", {
      participantId: "p1",
      displayName: "Ada",
      dates: ["2026-10-02"],
    });
    setLocalParticipant("b", {
      participantId: "p2",
      displayName: "Bo",
      dates: [],
    });
    assert.deepEqual(getLocalParticipant("a"), {
      participantId: "p1",
      displayName: "Ada",
      dates: ["2026-10-02"],
    });
    clearLocalParticipant("a");
    assert.equal(getLocalParticipant("a"), null);
    assert.equal(getLocalParticipant("missing"), null);
    assert.equal(getLocalParticipant("b")?.displayName, "Bo");
  });

  it("ignores malformed storage and drops invalid entries", () => {
    installStorage();
    memory.set("moment.participants.v1", "{");
    assert.equal(getLocalParticipant("a"), null);

    memory.set("moment.participants.v1", "null");
    assert.equal(getLocalParticipant("a"), null);

    memory.set("moment.participants.v1", JSON.stringify(["nope"]));
    assert.equal(getLocalParticipant("a"), null);

    memory.set(
      "moment.participants.v1",
      JSON.stringify({
        good: { participantId: "p", displayName: "Ada", dates: ["2026-10-02"] },
        bad: { participantId: 1, displayName: "Bo", dates: [] },
        empty: null,
      }),
    );
    assert.equal(getLocalParticipant("good")?.displayName, "Ada");
    assert.equal(getLocalParticipant("bad"), null);
  });
});
