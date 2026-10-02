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
| `test`      | `npm test` — unit tests, smoke config guard, and ≥90% coverage        |
| `build`     | `npm run build`                                                        |
| `api-smoke` | Ephemeral Postgres, migrations, local server, `npm run api-smoke`      |
| `e2e`       | Same local stack as `api-smoke`, then `npm run test:e2e` (Playwright)  |

If `lint`, `typecheck`, `test`, `build`, `api-smoke`, or `e2e` is red, do not
merge the pull request into `master`.

## Unit coverage

`npm test` (`scripts/run-unit.mjs`) runs `node --test` with V8 coverage
(`--experimental-test-coverage`). The `test` job fails when any enforced
metric is below **90%**.

Node's V8 report has lines, branches, and functions. It does not emit a
separate statements percentage. Line coverage is the statement equivalent
and is held to the same 90% threshold. c8 is not used: its Istanbul loader
does not see modules loaded by Node's native TypeScript stripper, so it
would not measure this suite.

Include:

- `src/lib/**/*.ts`
- `src/i18n/routing.ts`
- `scripts/smoke-targets.mjs`

Exclude (not part of the unit percentage):

- `**/*.test.ts` — the tests themselves
- `src/lib/prisma.ts` — Prisma Client singleton over the generated client
- `src/lib/useApiErrorMessage.ts` — thin `next-intl` hook; the key map lives in `src/lib/apiErrorMessage.ts` and is included
- `src/lib/drafts.tsx`, `src/app/**`, `src/components/**`, `src/middleware.ts`, `src/i18n/navigation.ts`, `src/i18n/request.ts` — Next and React shells, exercised by `api-smoke` and Playwright
- `scripts/api-smoke.mjs` — HTTP integration script, executed by the `api-smoke` job rather than the unit percentage

There is no `continue-on-error` on `test`. A coverage miss fails the job.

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
6. Expects `404` `moment_not_found` for an unknown invite token on both `GET /api/invite/:token` and the intersection route.
7. Before anyone submits, expects every day in the range at `count: 0` / `total: 0`.
8. Expects `400` `invalid_request` for a non-JSON create body, an inverted `date_start` / `date_end`, an impossible calendar date, and a blank title.
9. Expects `400` for a non-JSON availability body, an empty `dates` array, and a date before `date_start`.
10. Expects `404` `participant_not_found` for an unknown `participant_id`.
11. Resubmits with that `participant_id` (duplicate dates collapse) and expects the intersection to drop the removed days.
12. Expects `409` `display_name_taken` when that participant is renamed onto another participant's name.
13. Accepts the range endpoints (`date_start` and `date_end`) for a new display name.
14. On the range moment, expects `date_mode: "range"`, `dates: null`, and an intersection that still lists every day from `date_start` through `date_end`. An out-of-range vote is `400` `invalid_request` with message `one or more dates fall outside the moment date range`.
15. Creates a `dates` moment from an unsorted list with a duplicate. Expects sorted unique candidates, `date_start` / `date_end` equal to the min and max, and an intersection that contains only those candidates.
16. Submits candidate votes, then expects `400` `invalid_request` with message `one or more dates are not candidate dates` for a gap day and for a day outside the bounding window. The intersection is unchanged.
17. Expects `409` `display_name_taken` on that dates moment, including a rename onto another participant, and expects `participant_id` to stay stable on edit.
18. Expects `400` `invalid_request` for an empty `dates` array on create, and expects an explicit `date_mode: "range"` create to read back with `dates: null`.
19. Expects `GET /api/health` to return `{ "ok": true }`.

Every assertion runs on each smoke. The script exits non-zero on the first miss. The job does not set `continue-on-error` and does not skip these cases.

Each run uses a unique moment title, so a long-lived local database can be
reused. CI throws the database away.

## Client E2E

Job `e2e` in `.github/workflows/ci.yml` runs the Playwright suite
(`npm run test:e2e`) in Chromium, plus a 390×844 WebKit project for
`e2e/slow-date-selection.spec.ts`. It uses the same ephemeral Postgres,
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

The suite is three specs, all required:

1. `e2e/happy-path.spec.ts` — create, copy, two submissions, unanimous labels.
2. `e2e/display-name-conflict.spec.ts` — a second browser using the same display name sees the taken-name error and can submit under a different name.
3. `e2e/edit-availability.spec.ts` — the day drawer, edit, and resubmit. A day outside the moment range stays disabled, and the heatmap counts follow the new selection.

A break on any of those paths turns `e2e` red. `npm run test:e2e` must exit
non-zero if any test fails or is skipped as a critical case. The workflow
does not set `continue-on-error` on `e2e`. Chromium runs the suite.
`webkit-mobile` and `chromium-mobile` run `e2e/slow-date-selection.spec.ts`
at 390×844 with touch. That spec defers the React commit across several
taps so a stale full-array replace cannot pass.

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

## Schema migration and HOLD

A pull request that changes the schema (`prisma/**`), or that would cause
such an unreleased schema change to go live, may merge into `master` only
after it is confirmed the production database has had that migration applied
by hand. Until AWA-62 restores `prisma migrate deploy`, production
migrations stay manual.

Do not merge a pull request that has a HOLD comment. Do not merge a pull
request that PM or Justin asked to pause, unless it has been explicitly
released.
