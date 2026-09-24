import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { useUiStore } from "./uiStore.ts";

describe("ui store", () => {
  it("opens and closes the selected day", () => {
    useUiStore.getState().closeDate();
    assert.equal(useUiStore.getState().selectedDate, null);
    useUiStore.getState().openDate("2026-10-02");
    assert.equal(useUiStore.getState().selectedDate, "2026-10-02");
    useUiStore.getState().closeDate();
    assert.equal(useUiStore.getState().selectedDate, null);
  });
});
