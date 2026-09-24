import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  addLocalCreated,
  clearLocalCreated,
  listLocalCreated,
} from "./localCreated.ts";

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

const first = {
  momentId: "m1",
  inviteToken: "tok-1",
  title: "Dinner",
  createdAt: "2026-09-24T00:00:00.000Z",
};

describe("local created storage", () => {
  it("is a no-op when window is unavailable", () => {
    assert.deepEqual(listLocalCreated(), []);
    addLocalCreated(first);
    clearLocalCreated("m1");
    assert.deepEqual(listLocalCreated(), []);
    assert.equal(memory.size, 0);
  });

  it("round-trips created moments and clears one id without touching others", () => {
    installStorage();
    addLocalCreated(first);
    addLocalCreated({
      momentId: "m2",
      inviteToken: "tok-2",
      createdAt: "2026-09-24T01:00:00.000Z",
    });
    assert.deepEqual(listLocalCreated(), [
      first,
      {
        momentId: "m2",
        inviteToken: "tok-2",
        createdAt: "2026-09-24T01:00:00.000Z",
      },
    ]);
    clearLocalCreated("m1");
    assert.deepEqual(listLocalCreated(), [
      {
        momentId: "m2",
        inviteToken: "tok-2",
        createdAt: "2026-09-24T01:00:00.000Z",
      },
    ]);
    clearLocalCreated("missing");
    assert.equal(listLocalCreated()[0]?.inviteToken, "tok-2");
    assert.equal(memory.has("moment.participants.v1"), false);
  });

  it("updates the same momentId in place", () => {
    installStorage();
    addLocalCreated(first);
    addLocalCreated({
      ...first,
      title: "Lunch",
      inviteToken: "tok-1b",
      createdAt: "2026-09-24T02:00:00.000Z",
    });
    const rows = listLocalCreated();
    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0], {
      momentId: "m1",
      inviteToken: "tok-1b",
      title: "Lunch",
      createdAt: "2026-09-24T02:00:00.000Z",
    });
  });

  it("ignores malformed storage, invalid rows, and invalid writes", () => {
    installStorage();
    memory.set("moment.created.v1", "{");
    assert.deepEqual(listLocalCreated(), []);

    memory.set("moment.created.v1", "null");
    assert.deepEqual(listLocalCreated(), []);

    memory.set("moment.created.v1", JSON.stringify(["nope"]));
    assert.deepEqual(listLocalCreated(), []);

    memory.set("moment.created.v1", JSON.stringify("nope"));
    assert.deepEqual(listLocalCreated(), []);

    memory.set(
      "moment.created.v1",
      JSON.stringify({
        m1: first,
        bad: { momentId: 1, inviteToken: "t", createdAt: "x" },
        mismatch: {
          momentId: "other",
          inviteToken: "t",
          createdAt: "2026-09-24T00:00:00.000Z",
        },
        untitled: {
          momentId: "m3",
          inviteToken: "tok-3",
          title: 12,
          createdAt: "2026-09-24T00:00:00.000Z",
        },
        empty: null,
        blankToken: {
          momentId: "m4",
          inviteToken: "",
          createdAt: "2026-09-24T00:00:00.000Z",
        },
        blankWhen: {
          momentId: "m5",
          inviteToken: "tok-5",
          createdAt: "",
        },
      }),
    );
    assert.deepEqual(listLocalCreated(), [first]);

    addLocalCreated({
      momentId: "",
      inviteToken: "tok",
      createdAt: "2026-09-24T00:00:00.000Z",
    });
    assert.deepEqual(listLocalCreated(), [first]);
  });
});
