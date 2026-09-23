# Quality gate

Any failing CI check on a pull request means **do not merge into `master`**.
Whoever merges is responsible. A red job is fixed first, then the pull request
is merged.

The rule covers every job in `.github/workflows/ci.yml`:

- `lint`
- `typecheck`
- `test`
- `build`
- `api-smoke`
- `e2e`

One red job among those six is enough. Do not merge that pull request into
`master`.

GitHub required checks and rulesets may still be off while Staff evaluates
them separately. Until Staff re-enables those checks, GitHub may still allow
a hard merge of a red pull request. The written rule still forbids that
merge. The person who merges owns the risk.

This page records the process rule. It does not change GitHub settings or
Vercel settings.

Merging into `master` auto-deploys production on Vercel. There is no Promote
step in front of that deploy. The jobs do not call production. `api-smoke`
and `e2e` refuse production Vercel and production Supabase targets.

## CI checks

Workflow: `.github/workflows/ci.yml`, on pull requests and on pushes to
`master`.

| Check       | What it runs                                                           |
| ----------- | ---------------------------------------------------------------------- |
| `lint`      | `npm run lint`                                                         |
| `typecheck` | `npm run typecheck`                                                    |
| `test`      | `npm test` (unit tests plus the smoke config guard)                    |
| `build`     | `npm run build`                                                        |
| `api-smoke` | Ephemeral Postgres, migrations, local server, `npm run api-smoke`      |
| `e2e`       | Same local stack as `api-smoke`, then `npm run test:e2e` (Playwright)  |

If `lint`, `typecheck`, `test`, `build`, `api-smoke`, or `e2e` is red, do not
merge the pull request into `master`.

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

## Client E2E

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

A red `e2e` is the same stop as a red `lint`, `typecheck`, `test`, `build`,
or `api-smoke`: do not merge into `master` until it is green.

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

The same guard runs for `e2e` before migrate. Do not point `E2E_BASE_URL`,
`SMOKE_BASE_URL`, or the database URLs at production Vercel or production
Supabase. The workflow does not skip `api-smoke` or `e2e` when that
configuration is missing or unsafe.

## Production auto-deploy

Merging into `master` auto-deploys production on Vercel. There is no Promote
step. A green run of `lint`, `typecheck`, `test`, `build`, `api-smoke`, and
`e2e` is what the process requires before that merge. The merge is the
production release.
