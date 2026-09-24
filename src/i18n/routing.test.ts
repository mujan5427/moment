import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { routing, toBcp47 } from "./routing.ts";

describe("routing", () => {
  it("keeps zh-tw and en-us with an English default", () => {
    assert.deepEqual(routing.locales, ["zh-tw", "en-us"]);
    assert.equal(routing.defaultLocale, "en-us");
    assert.equal(routing.localePrefix, "always");
  });

  it("maps path locales onto BCP 47 tags", () => {
    assert.equal(toBcp47("zh-tw"), "zh-TW");
    assert.equal(toBcp47("en-us"), "en-US");
    assert.equal(toBcp47("fr"), "en-US");
  });
});