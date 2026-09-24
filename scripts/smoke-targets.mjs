/**
 * Fail-closed URL guard shared by api-smoke and the Playwright client E2E.
 *
 * Refuses production Vercel (`moment-self.vercel.app` / any `vercel.app`
 * host) and production Supabase (`db.nbdjmbupsqvmyreetixx.supabase.co`,
 * project ref `nbdjmbupsqvmyreetixx`, or any `supabase.co` host).
 * Database and base URLs must be loopback.
 */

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
  // Node reports IPv6 hosts with brackets (`[::1]`). The loopback set stores `::1`.
  const host = url.hostname;
  if (host.startsWith("[") && host.endsWith("]")) return host.slice(1, -1);
  return host;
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
          `${name} matches ${label}. Refusing production and hosted Vercel/Supabase targets.`,
        );
      }
    }
  }

  const missing = REQUIRED.filter((name) => !env[name]?.trim());
  if (missing.length > 0) {
    throw new SmokeConfigError(
      `missing ${missing.join(", ")}. This check does not skip. Set DATABASE_URL and DIRECT_URL to ephemeral/local Postgres and SMOKE_BASE_URL to http://127.0.0.1:3000.`,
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
