/**
 * API smoke for the AWA-48 quality gate.
 *
 * Talks only to a loopback server backed by ephemeral/local Postgres.
 * Refuses production Vercel (`moment-self.vercel.app` / any `vercel.app`
 * host) and production Supabase (`db.nbdjmbupsqvmyreetixx.supabase.co`,
 * project ref `nbdjmbupsqvmyreetixx`, or any `supabase.co` host).
 *
 *   node scripts/api-smoke.mjs --check   # env guard only (run before migrate)
 *   node scripts/api-smoke.mjs           # guard, then the HTTP flow
 */

import { pathToFileURL } from "node:url";

const REQUIRED = ["DATABASE_URL", "DIRECT_URL", "SMOKE_BASE_URL"];

// More specific markers first so the error names the production target.
const FORBIDDEN = [
  ["moment-self.vercel.app", "production Vercel app moment-self.vercel.app"],
  [
    "db.nbdjmbupsqvmyreetixx.supabase.co",
    "production Supabase host db.nbdjmbupsqvmyreetixx.supabase.co",
  ],
  ["nbdjmbupsqvmyreetixx", "production Supabase project nbdjmbupsqvmyreetixx"],
  ["supabase.co", "a supabase.co host"],
  ["vercel.app", "a vercel.app host"],
];

const LOOPBACK = new Set(["localhost", "127.0.0.1", "::1"]);

const CHECKED_URLS = [
  "DATABASE_URL",
  "DIRECT_URL",
  "SMOKE_BASE_URL",
  "NEXT_PUBLIC_APP_URL",
];

export class SmokeConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = "SmokeConfigError";
  }
}

function hostnameOf(name, value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new SmokeConfigError(`${name} is not a parseable URL; refusing to continue`);
  }
  if (!url.hostname) {
    throw new SmokeConfigError(`${name} has no host; refusing to continue`);
  }
  return url.hostname;
}

/**
 * @param {NodeJS.ProcessEnv} env
 */
export function assertSafeTargets(env) {
  for (const name of CHECKED_URLS) {
    const value = env[name];
    if (!value?.trim()) continue;
    const lower = value.toLowerCase();
    for (const [marker, label] of FORBIDDEN) {
      if (lower.includes(marker)) {
        throw new SmokeConfigError(
          `${name} matches ${label}. api-smoke refuses production and hosted Vercel/Supabase targets.`,
        );
      }
    }
  }

  const missing = REQUIRED.filter((name) => !env[name]?.trim());
  if (missing.length > 0) {
    throw new SmokeConfigError(
      `missing ${missing.join(", ")}. api-smoke is a required check and does not skip. Set DATABASE_URL and DIRECT_URL to ephemeral/local Postgres and SMOKE_BASE_URL to http://127.0.0.1:3000.`,
    );
  }

  for (const name of ["DATABASE_URL", "DIRECT_URL", "SMOKE_BASE_URL"]) {
    const host = hostnameOf(name, env[name]);
    if (!LOOPBACK.has(host)) {
      throw new SmokeConfigError(
        `${name} host must be loopback (localhost, 127.0.0.1, or ::1); got ${host}.`,
      );
    }
  }

  if (env.NEXT_PUBLIC_APP_URL?.trim()) {
    const host = hostnameOf("NEXT_PUBLIC_APP_URL", env.NEXT_PUBLIC_APP_URL);
    if (!LOOPBACK.has(host)) {
      throw new SmokeConfigError(
        `NEXT_PUBLIC_APP_URL host must be loopback (localhost, 127.0.0.1, or ::1); got ${host}.`,
      );
    }
  }
}

function hostForLog(value) {
  try {
    return new URL(value).host;
  } catch {
    return "(unparsed)";
  }
}

/**
 * @param {string} base
 * @param {string} method
 * @param {string} path
 * @param {unknown} [body]
 */
async function request(base, method, path, body) {
  const url = new URL(path, base.endsWith("/") ? base : `${base}/`);
  let response;
  try {
    response = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(`${method} ${url} failed (${detail}). The local server must already be running.`);
  }

  const text = await response.text();
  let json = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }
  return { status: response.status, json, text };
}

function snippet(res) {
  if (res.json) return JSON.stringify(res.json).slice(0, 400);
  return (res.text || "").slice(0, 400);
}

function expectStatus(step, res, status) {
  if (res.status !== status) {
    throw new Error(`${step}: expected HTTP ${status}, got ${res.status} (${snippet(res)})`);
  }
}

/**
 * @param {string} base
 */
export async function runFlow(base) {
  const stamp = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const title = `api-smoke ${stamp}`;
  const shared = ["2026-10-02", "2026-10-03"];
  const onlyAda = "2026-10-04";

  const created = await request(base, "POST", "/api/moments", {
    title,
    date_start: "2026-10-01",
    date_end: "2026-10-07",
  });
  expectStatus("create moment", created, 201);
  const token = created.json?.invite_token;
  if (typeof token !== "string" || token.length === 0) {
    throw new Error(`create moment: response missing invite_token (${snippet(created)})`);
  }
  const inviteUrl = String(created.json?.invite_url ?? "");
  if (inviteUrl.toLowerCase().includes("vercel.app") || inviteUrl.toLowerCase().includes("supabase.co")) {
    throw new Error("create moment: invite_url points at Vercel or Supabase; refusing to continue");
  }

  const ada = await request(base, "PUT", `/api/invite/${token}/availability`, {
    display_name: "Ada",
    timezone: "Asia/Taipei",
    dates: [...shared, onlyAda],
  });
  expectStatus("submit Ada", ada, 200);
  if (typeof ada.json?.participant_id !== "string") {
    throw new Error(`submit Ada: response missing participant_id (${snippet(ada)})`);
  }

  const bo = await request(base, "PUT", `/api/invite/${token}/availability`, {
    display_name: "Bo",
    dates: shared,
  });
  expectStatus("submit Bo", bo, 200);

  const intersection = await request(base, "GET", `/api/invite/${token}/intersection`);
  expectStatus("intersection", intersection, 200);
  const dates = intersection.json?.dates;
  if (!Array.isArray(dates)) {
    throw new Error(`intersection: response missing dates (${snippet(intersection)})`);
  }

  const byDate = new Map(dates.map((row) => [row.date, row]));
  for (const day of shared) {
    const row = byDate.get(day);
    if (!row?.isUnanimous || row.count !== 2 || row.total !== 2) {
      throw new Error(
        `intersection: ${day} should be unanimous for Ada and Bo (${JSON.stringify(row)})`,
      );
    }
    const voters = Array.isArray(row.voters) ? row.voters : [];
    if (!voters.includes("Ada") || !voters.includes("Bo")) {
      throw new Error(`intersection: ${day} voters missing Ada or Bo (${JSON.stringify(row)})`);
    }
  }

  const partial = byDate.get(onlyAda);
  if (!partial || partial.isUnanimous || partial.count !== 1 || partial.total !== 2) {
    throw new Error(
      `intersection: ${onlyAda} should be partial (Ada only) (${JSON.stringify(partial)})`,
    );
  }

  const duplicate = await request(base, "PUT", `/api/invite/${token}/availability`, {
    display_name: "Ada",
    dates: shared,
  });
  expectStatus("duplicate display_name", duplicate, 409);
  if (duplicate.json?.error !== "display_name_taken") {
    throw new Error(
      `duplicate display_name: expected error display_name_taken (${snippet(duplicate)})`,
    );
  }

  const outOfRange = await request(base, "PUT", `/api/invite/${token}/availability`, {
    display_name: "Cy",
    dates: ["2026-12-01"],
  });
  expectStatus("out-of-range date", outOfRange, 400);

  const unknown = await request(
    base,
    "GET",
    "/api/invite/smoke-token-does-not-exist/intersection",
  );
  expectStatus("unknown token", unknown, 404);
  if (unknown.json?.error !== "moment_not_found") {
    throw new Error(`unknown token: expected error moment_not_found (${snippet(unknown)})`);
  }

  console.log(`api-smoke: ok (${title})`);
}

async function main() {
  try {
    assertSafeTargets(process.env);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`api-smoke: ${message}`);
    process.exit(1);
  }

  const checkOnly = process.argv.includes("--check");
  console.log(
    `api-smoke: DATABASE_URL host ${hostForLog(process.env.DATABASE_URL)} ; SMOKE_BASE_URL host ${hostForLog(process.env.SMOKE_BASE_URL)}`,
  );
  if (checkOnly) {
    console.log("api-smoke: config check passed");
    return;
  }

  try {
    await runFlow(process.env.SMOKE_BASE_URL);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`api-smoke: ${message}`);
    process.exit(1);
  }
}

function isDirectRun() {
  const entry = process.argv[1];
  if (!entry) return false;
  return import.meta.url === pathToFileURL(entry).href;
}

if (isDirectRun()) {
  await main();
}
