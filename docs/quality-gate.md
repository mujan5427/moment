# Quality gate (AWA-48)

Merges to `master` stay blocked until the GitHub Actions checks below are
green. This gate does not deploy production, and it does not call production.

Client E2E is signal-only. It does not block merge. See below.

## Required checks

Workflow: `.github/workflows/ci.yml`, on pull requests and on pushes to
`master`.

| Check        | What it runs                                                                 |
| ------------ | ---------------------------------------------------------------------------- |
| `lint`       | `npm run lint`                                                               |
| `typecheck`  | `npm run typecheck`                                                          |
| `test`       | `npm test` (unit tests plus the smoke config guard)                         |
| `build`      | `npm run build`                                                              |
| `api-smoke`  | Ephemeral Postgres, migrations, local server, `npm run api-smoke`           |

`api-smoke` starts Postgres 16 as a GitHub Actions service container, applies
`prisma migrate deploy`, builds the app, and listens on `127.0.0.1:3000`.
The database is discarded with the job. There is no staging Supabase project
and no Vercel Preview database.

`scripts/api-smoke.mjs` then:

1. Creates a moment (`POST /api/moments`).
2. Submits availability for two participants.
3. Reads `GET /api/invite/:token/intersection` and requires the shared days to be unanimous.
4. Expects `409` `display_name_taken` when a second participant reuses a display name.
5. Expects `400` when a date falls outside the moment range.
6. Expects `404` `moment_not_found` for an unknown invite token.

Each run uses a unique moment title, so a long-lived local database can be
reused. CI throws the database away.

## Client E2E (signal only)

Job `e2e` in `.github/workflows/ci.yml` runs one Playwright happy path
(`npm run test:e2e`) in Chromium. It uses the same ephemeral Postgres,
`prisma migrate deploy`, and `next start` on `127.0.0.1:3000` as `api-smoke`.
`node scripts/api-smoke.mjs --check` runs before migrate. Playwright loads
`playwright.config.ts`, which calls `assertSafeTargets` from
`scripts/smoke-targets.mjs` (the same guard as `api-smoke`) with the E2E base
URL (`E2E_BASE_URL`, else `SMOKE_BASE_URL`, else `http://127.0.0.1:3000`).
There is no production Vercel host and no production Supabase host in that
config.

The spec drives the real UI, not the HTTP API:

1. Create a moment on `/en-us` (title, vote-from, vote-to).
2. Read the share link and copy it. The link must be loopback, and must not
   contain `vercel.app`, `supabase.co`, or `nbdjmbupsqvmyreetixx`.
3. Open that link as two participants (separate browser contexts) and submit
   availability on the calendar.
4. Assert the overlap copy, the "Works for everyone" chips, and the heatmap
   accessible names. Shared days are `{date}, 2 of 2 available`. A day only
   one person picked is `{date}, 1 of 2 available` and is not a unanimous chip.

`e2e` is not a required status check. A red `e2e` shows on the pull request
and does not block merge. Branch protection still requires only `lint`,
`typecheck`, `test`, `build`, and `api-smoke`.

A break on that path turns `e2e` red: if create, copy, either submit, or the
unanimous heatmap labels are missing or wrong, `npm run test:e2e` exits
non-zero and the job fails. The workflow does not set `continue-on-error` on
`e2e`.

## Production is refused

`api-smoke` fails closed before any migration or HTTP call (`node scripts/api-smoke.mjs --check`) when configuration is missing or unsafe.

`DATABASE_URL`, `DIRECT_URL`, and `SMOKE_BASE_URL` must be set. Hosts must be
loopback (`localhost`, `127.0.0.1`, or `::1`). `NEXT_PUBLIC_APP_URL`, when set,
must be loopback too.

The check fails if any of those values contains:

- `moment-self.vercel.app`
- any `vercel.app` host
- `db.nbdjmbupsqvmyreetixx.supabase.co`
- production project ref `nbdjmbupsqvmyreetixx`
- any `supabase.co` host

No GitHub secret is required for this workflow. Do not add production
`DATABASE_URL` or the production app URL to the job.

## Promote, not auto-deploy

A green check on `master` is not a production release. Turn off Vercel’s
automatic production deployment for `master`. Ship with **Promote** of a
deployment that has already passed this gate.

## Bypass

Bypass is denied by default. A red required check stays red; the workflow does
not skip `api-smoke` when configuration is missing.

Overriding branch protection takes an explicit note on the pull request from
the person accepting the risk: why the override is needed, and confirmation
that production Vercel and production Supabase were not used as the test target.

## Branch protection

On `master`, require these status checks before merging:

- `lint`
- `typecheck`
- `test`
- `build`
- `api-smoke`
