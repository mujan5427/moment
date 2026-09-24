import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { assertSafeTargets, SmokeConfigError } from "./api-smoke.mjs";

const script = fileURLToPath(new URL("./api-smoke.mjs", import.meta.url));

const localEnv = {
  DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:5432/moment",
  DIRECT_URL: "postgresql://postgres:postgres@127.0.0.1:5432/moment",
  SMOKE_BASE_URL: "http://127.0.0.1:3000",
  NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3000",
};

function runCli(env) {
  return spawnSync(process.execPath, [script, "--check"], {
    env: { PATH: process.env.PATH, ...env },
    encoding: "utf8",
  });
}

describe("api-smoke config guard", () => {
  it("accepts loopback Postgres and a loopback base URL", () => {
    assert.doesNotThrow(() => assertSafeTargets(localEnv));
  });

  it("accepts localhost as well as 127.0.0.1", () => {
    assert.doesNotThrow(() =>
      assertSafeTargets({
        ...localEnv,
        DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/moment",
        DIRECT_URL: "postgresql://postgres:postgres@localhost:5432/moment",
        SMOKE_BASE_URL: "http://localhost:3000",
      }),
    );
  });

  it("fails closed when required variables are missing", () => {
    assert.throws(
      () => assertSafeTargets({}),
      (err) => {
        assert.ok(err instanceof SmokeConfigError);
        assert.match(err.message, /missing DATABASE_URL, DIRECT_URL, SMOKE_BASE_URL/);
        assert.match(err.message, /does not skip/);
        return true;
      },
    );
  });

  it("rejects the production Vercel app", () => {
    const result = runCli({
      ...localEnv,
      SMOKE_BASE_URL: "https://moment-self.vercel.app",
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /moment-self\.vercel\.app/);
  });

  it("rejects any vercel.app host", () => {
    assert.throws(
      () =>
        assertSafeTargets({
          ...localEnv,
          SMOKE_BASE_URL: "https://moment-git-preview.vercel.app",
        }),
      /vercel\.app/,
    );
  });

  it("rejects the production Supabase host", () => {
    const result = runCli({
      ...localEnv,
      DATABASE_URL:
        "postgresql://postgres:secret@db.nbdjmbupsqvmyreetixx.supabase.co:5432/postgres",
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /db\.nbdjmbupsqvmyreetixx\.supabase\.co/);
  });

  it("rejects a pooler URL that carries the production project ref", () => {
    assert.throws(
      () =>
        assertSafeTargets({
          ...localEnv,
          DIRECT_URL:
            "postgresql://postgres.nbdjmbupsqvmyreetixx:secret@aws-0-us-east-1.pooler.supabase.com:5432/postgres",
        }),
      /nbdjmbupsqvmyreetixx/,
    );
  });

  it("rejects any supabase.co host", () => {
    assert.throws(
      () =>
        assertSafeTargets({
          ...localEnv,
          DATABASE_URL: "postgresql://postgres:secret@db.example.supabase.co:5432/postgres",
        }),
      /supabase\.co/,
    );
  });

  it("rejects a non-loopback host even when it is not a known production name", () => {
    assert.throws(
      () =>
        assertSafeTargets({
          ...localEnv,
          SMOKE_BASE_URL: "https://staging.example.com",
        }),
      /loopback/,
    );
  });

  it("rejects a production app URL used for invite links", () => {
    assert.throws(
      () =>
        assertSafeTargets({
          ...localEnv,
          NEXT_PUBLIC_APP_URL: "https://moment-self.vercel.app",
        }),
      /moment-self\.vercel\.app/,
    );
  });

  it("accepts an IPv6 loopback base URL", () => {
    assert.doesNotThrow(() =>
      assertSafeTargets({
        ...localEnv,
        SMOKE_BASE_URL: "http://[::1]:3000",
      }),
    );
  });

  it("treats a blank required variable as missing", () => {
    assert.throws(
      () => assertSafeTargets({ ...localEnv, DATABASE_URL: "   " }),
      /missing DATABASE_URL/,
    );
  });

  it("rejects an unparseable URL and a URL with no host", () => {
    assert.throws(
      () => assertSafeTargets({ ...localEnv, DATABASE_URL: "not a url" }),
      /not a parseable URL/,
    );
    assert.throws(
      () => assertSafeTargets({ ...localEnv, DIRECT_URL: "file:///tmp/moment.db" }),
      /has no host/,
    );
  });

  it("rejects a non-loopback public app URL that is not a known production host", () => {
    assert.throws(
      () =>
        assertSafeTargets({
          ...localEnv,
          NEXT_PUBLIC_APP_URL: "http://10.0.0.8:3000",
        }),
      /NEXT_PUBLIC_APP_URL host must be loopback/,
    );
  });

  it("CLI --check exits 0 for loopback targets and does not require a server", () => {
    const result = runCli(localEnv);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /config check passed/);
    assert.doesNotMatch(result.stdout, /postgres:postgres/);
  });
});
