import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import { getPublicAppUrl, getServerEnv, publicEnv } from "./env.ts";

const KEYS = ["DATABASE_URL", "DIRECT_URL", "NEXT_PUBLIC_APP_URL"] as const;
const previous = Object.fromEntries(KEYS.map((key) => [key, process.env[key]]));

afterEach(() => {
  for (const key of KEYS) {
    if (previous[key] === undefined) delete process.env[key];
    else process.env[key] = previous[key];
  }
});

describe("server env", () => {
  it("parses loopback URLs", () => {
    process.env.DATABASE_URL = "postgresql://postgres:postgres@127.0.0.1:5432/moment";
    process.env.DIRECT_URL = "postgresql://postgres:postgres@127.0.0.1:5432/moment";
    process.env.NEXT_PUBLIC_APP_URL = "http://127.0.0.1:3000";
    assert.deepEqual(getServerEnv(), {
      DATABASE_URL: process.env.DATABASE_URL,
      DIRECT_URL: process.env.DIRECT_URL,
      NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    });
  });

  it("throws when a URL is missing or not a URL", () => {
    delete process.env.DATABASE_URL;
    delete process.env.DIRECT_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;
    assert.throws(() => getServerEnv());

    process.env.DATABASE_URL = "not-a-url";
    process.env.DIRECT_URL = "postgresql://postgres:postgres@127.0.0.1:5432/moment";
    process.env.NEXT_PUBLIC_APP_URL = "http://127.0.0.1:3000";
    assert.throws(() => getServerEnv());
  });

  it("falls back to localhost when the public app URL is unset", () => {
    delete process.env.NEXT_PUBLIC_APP_URL;
    assert.equal(getPublicAppUrl(), "http://localhost:3000");
    assert.equal(publicEnv.appUrl, "http://localhost:3000");

    process.env.NEXT_PUBLIC_APP_URL = "http://127.0.0.1:3000";
    assert.equal(getPublicAppUrl(), "http://127.0.0.1:3000");
    assert.equal(publicEnv.appUrl, "http://127.0.0.1:3000");
  });
});
