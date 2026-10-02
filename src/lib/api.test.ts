import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { AxiosError } from "axios";

import { ApiError, createApi, getApiErrorCode, qk } from "./api.ts";

function axiosError(
  message: string,
  data?: { error?: string; message?: string; issues?: { message: string }[] },
) {
  return new AxiosError(message, "ERR_BAD_REQUEST", undefined, undefined, {
    data,
    status: 400,
    statusText: "Bad Request",
    headers: {},
    config: { headers: {} } as never,
  });
}

function client(impl: {
  post?: (...args: unknown[]) => Promise<{ data: unknown }>;
  get?: (...args: unknown[]) => Promise<{ data: unknown }>;
  put?: (...args: unknown[]) => Promise<{ data: unknown }>;
}) {
  return {
    post: impl.post ?? (async () => ({ data: {} })),
    get: impl.get ?? (async () => ({ data: {} })),
    put: impl.put ?? (async () => ({ data: {} })),
  } as Parameters<typeof createApi>[0];
}

describe("ApiError", () => {
  it("keeps a stable code and ignores non-ApiError values", () => {
    const err = new ApiError("taken", "display_name_taken");
    assert.equal(err.name, "ApiError");
    assert.equal(err.message, "taken");
    assert.equal(getApiErrorCode(err), "display_name_taken");
    assert.equal(getApiErrorCode(new ApiError("plain")), undefined);
    assert.equal(getApiErrorCode(new Error("x")), undefined);
    assert.equal(getApiErrorCode("x"), undefined);
  });

  it("exposes query keys", () => {
    assert.deepEqual(qk.moment("tok"), ["moment", "tok"]);
    assert.deepEqual(qk.intersection("tok"), ["moment", "tok", "intersection"]);
  });
});

describe("createApi", () => {
  it("returns response data and encodes the invite token", async () => {
    const calls: unknown[][] = [];
    const api = createApi(
      client({
        post: async (...args) => {
          calls.push(args);
          return { data: { id: "m1", invite_token: "t", invite_url: "http://127.0.0.1:3000/m/t" } };
        },
        get: async (url) => {
          calls.push([url]);
          if (String(url).endsWith("/intersection")) {
            return { data: { dates: [] } };
          }
          return {
            data: {
              id: "m1",
              title: "Brunch",
              date_mode: "range",
              date_start: "2026-10-01",
              date_end: "2026-10-07",
              dates: null,
            },
          };
        },
        put: async (...args) => {
          calls.push(args);
          return { data: { participant_id: "p1", moment_id: "m1" } };
        },
      }),
    );

    const created = await api.createMoment({
      title: "Brunch",
      date_start: "2026-10-01",
      date_end: "2026-10-07",
    });
    assert.equal(created.invite_token, "t");
    assert.deepEqual(calls[0], [
      "/api/moments",
      { title: "Brunch", date_start: "2026-10-01", date_end: "2026-10-07" },
    ]);

    const moment = await api.getMoment("a/b c");
    assert.equal(moment.title, "Brunch");
    assert.equal(moment.date_mode, "range");
    assert.equal(moment.dates, null);
    assert.equal(calls[1][0], "/api/invite/a%2Fb%20c");

    await api.createDatesMoment({
      title: "Picks",
      date_mode: "dates",
      dates: ["2026-11-02", "2026-11-01"],
    });
    assert.deepEqual(calls[2], [
      "/api/moments",
      { title: "Picks", date_mode: "dates", dates: ["2026-11-02", "2026-11-01"] },
    ]);

    const submitted = await api.submitAvailability("tok", {
      display_name: "Ada",
      dates: ["2026-10-02"],
    });
    assert.equal(submitted.participant_id, "p1");

    const intersection = await api.getIntersection("tok");
    assert.deepEqual(intersection.dates, []);
    assert.equal(calls[4][0], "/api/invite/tok/intersection");
  });

  it("prefers a Zod issue, then message, then error code, then the axios message", async () => {
    const cases = [
      {
        data: { error: "invalid_request", issues: [{ message: "title is required" }] },
        message: "title is required",
        code: "invalid_request",
      },
      {
        data: { error: "display_name_taken", message: "name in use" },
        message: "name in use",
        code: "display_name_taken",
      },
      {
        data: { error: "moment_not_found" },
        message: "moment_not_found",
        code: "moment_not_found",
      },
      {
        data: {},
        message: "network down",
        code: undefined,
      },
      {
        data: undefined,
        message: "no body",
        code: undefined,
      },
    ];

    for (const item of cases) {
      const api = createApi(
        client({
          post: async () => {
            throw axiosError(item.message, item.data);
          },
        }),
      );
      await assert.rejects(api.createMoment({
        title: "x",
        date_start: "2026-10-01",
        date_end: "2026-10-02",
      }), (err) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.message, item.message);
        assert.equal(err.code, item.code);
        return true;
      });
    }
  });

  it("rethrows a plain Error and wraps a non-Error throw", async () => {
    const plain = createApi(
      client({
        get: async () => {
          throw new Error("boom");
        },
      }),
    );
    await assert.rejects(() => plain.getMoment("tok"), { name: "Error", message: "boom" });

    const weird = createApi(
      client({
        put: async () => {
          throw "nope";
        },
      }),
    );
    await assert.rejects(
      () => weird.submitAvailability("tok", { display_name: "Ada", dates: ["2026-10-02"] }),
      (err) => err instanceof ApiError && err.message === "Request failed",
    );

    const intersection = createApi(
      client({
        get: async () => {
          throw axiosError("missing", { error: "moment_not_found", message: "gone" });
        },
      }),
    );
    await assert.rejects(() => intersection.getIntersection("missing"), (err) => {
      assert.ok(err instanceof ApiError);
      assert.equal(err.code, "moment_not_found");
      assert.equal(err.message, "gone");
      return true;
    });
  });
});
