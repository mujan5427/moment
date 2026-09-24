import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { ApiError } from "./api.ts";
import { apiErrorMessageKey } from "./apiErrorMessage.ts";

describe("apiErrorMessageKey", () => {
  it("maps stable API codes onto message keys", () => {
    assert.equal(
      apiErrorMessageKey(new ApiError("taken", "display_name_taken")),
      "displayNameTaken",
    );
    assert.equal(
      apiErrorMessageKey(new ApiError("missing", "moment_not_found")),
      "momentNotFound",
    );
    assert.equal(
      apiErrorMessageKey(new ApiError("missing", "participant_not_found")),
      "participantNotFound",
    );
    assert.equal(
      apiErrorMessageKey(new ApiError("bad", "invalid_request")),
      "invalidInput",
    );
  });

  it("maps known validation messages and falls back otherwise", () => {
    assert.equal(apiErrorMessageKey(new Error("title is required")), "titleRequired");
    assert.equal(
      apiErrorMessageKey(new Error("date_start must be on or before date_end")),
      "dateRange",
    );
    assert.equal(apiErrorMessageKey(new Error("something else")), "requestFailed");
    assert.equal(apiErrorMessageKey(new ApiError("no code")), "requestFailed");
    assert.equal(apiErrorMessageKey("nope"), "requestFailed");
  });
});
