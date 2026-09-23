# Quality gate (AWA-48)

Merges to `master` stay blocked until the GitHub Actions checks below are
green. This gate does not deploy production, and it does not call production.

Playwright is out of scope for this wave.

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
