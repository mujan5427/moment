# MEMORY.md

## Purpose

Durable product learnings for moment. This is not bot chat memory, and it is not a changelog or a TODO dump.

## File split

- `AGENTS.md` — hard enforceable rules.
- `docs/quality-gate.md` — the merge gate.
- `MEMORY.md` — learnings and invariants.
- `docs/memory-archive.md` — optional later home for retired entries. Do not create it until a tidy needs it.

## When to read, write, and tidy

- **Read** on start, before changing product behavior.
- **Write** after a bugfix or a new invariant, when the work is Done.
- **Tidy** about monthly, or when Active reaches roughly 30–50 entries. The QA seat owns that tidy in process.

## Promotion

Promote an entry into `AGENTS.md`, `docs/quality-gate.md`, or tests only when it is checkable, repeated or production-hurting, and stable. Never dump the whole of MEMORY into `AGENTS.md`.

## Active

One line per entry:

`- YYYY-MM-DD | symptom | root cause | prevention | refs (ticket/PR)`

- 2026-09-24 | A red CI job was treated as safe to merge | All six jobs are the gate: lint, typecheck, test, build, api-smoke, e2e | Do not merge to master while any of those six is red | docs/quality-gate.md
- 2026-09-24 | api-smoke or e2e could hit live data | Those jobs are local-only and refuse production hosts | Never run api-smoke or e2e against production Vercel or production Supabase | docs/quality-gate.md
- 2026-09-24 | A merge to master was assumed to wait for a release step | Vercel auto-deploys production on merge to master | Treat that merge as the production release; there is no Promote | docs/quality-gate.md
- 2026-09-24 | A second person on the same invite reused a display name and could overwrite the first | Availability belongs to one participant | Same invite plus a duplicate display name must return 409 display_name_taken and must not overwrite the other participant | docs/quality-gate.md
- 2026-09-24 | Commit subjects or trailers attributed the change or broke the message rules | Message rules live in AGENTS.md and hooks can re-add a trailer | English Conventional Commits; no AI, Cursor, or agent attribution; no Co-authored-by | AGENTS.md
- 2026-09-24 | Moments this browser created had no local record for a later claim | Guest create success only lived in React state | After a successful create, store `{ momentId, inviteToken, title?, createdAt }` under `moment.created.v1`, deduped by momentId, separate from participants; the list is a same-device bridge, not ownership | AWA-55
- 2026-09-25 | Create could skip writing `moment.created.v1` and unit tests still passed | `localCreated` tests never execute the home-page onSuccess wire | Happy-path E2E reads `moment.created.v1` after create and checks `moment.participants.v1` did not gain that moment | AWA-56
- 2026-10-02 | A create-page calendar day could land on the previous date in Asia/Taipei | `toISOString()` formats the UTC day, not the local calendar day | Build `YYYY-MM-DD` from local year/month/day (`toLocalYmd` / `fromLocalYmd`); unit test under `TZ=Asia/Taipei` and `America/Los_Angeles` | AWA-57
- 2026-10-02 | Past create-page days stayed selectable, or “today” could shift in Taiwan | Today was not taken from the local calendar day | Disable days before local today in the picker only; do not change `createMomentSchema` | AWA-57
- 2026-10-02 | A dates-mode gap day would show up as a zero-vote heatmap cell | Intersection walked `[date_start, date_end]` for every moment | `date_mode` `dates` stores candidate rows and scores only those dates; a non-candidate vote is `400` `invalid_request`; range stays the inclusive span and GET `dates` is `null` | AWA-58
- 2026-10-02 | Vercel `npm run build` failed typecheck after a Prisma schema change | CI runs `prisma generate` as its own step, and a cached install does not regenerate the client | `build` runs `prisma generate` before `next build`; do not add `prisma migrate deploy` to that script | AWA-58
- 2026-10-02 | Production 500 on invite after #23 merged | Auto-deploy on merge to master while the production migration is applied by hand | Do not merge a `prisma/**` change, or a pull request that would put such an unreleased change live, until the production database has had that migration applied by hand (until AWA-62 restores `migrate deploy`); do not merge a HOLD comment, or a pause from PM or Justin that has not been explicitly released | AWA-58, AWA-60, #23, AWA-62
- 2026-10-02 | The date-type segment looked like a CTA, and gap days looked selected | Selected segment used solid orange; non-candidate cells used #CCCCCC, darker than a candidate day | Selected segment is white with orange text and an orange ring; non-candidate days have no fill and `text-ink-45`, and the vote calendar also strikes them through | AWA-59
- 2026-10-02 | Dates-mode vote and heatmap subtitles looked like a continuous range | The shared header always formatted `date_start` — `date_end` | When `date_mode` is `dates`, the subtitle is the candidate count plus earliest–latest span (`datesSummary`); range and legacy moments keep the short-date line | AWA-63
- 2026-10-02 | A dates-mode subtitle wrapped with the en dash at the start of the next line | The span used a breakable space before `–`, inside the column beside the locale control | The subtitle is full width; each endpoint is `whitespace-nowrap`; the space before `–` is U+00A0 and the space after it can break | AWA-63
- 2026-10-02 | A fast second tap on a create-page day could be swallowed | iOS Safari can treat that tap as double-tap zoom when `touch-action` is `auto` | Day cells and buttons use `touch-action: manipulation`; E2E checks the computed value and rapid-tap parity in both modes. Emulation did not drop taps; a real device still has to confirm | AWA-67
- 2026-10-02 | Rapid taps on different create-page days dropped earlier taps, and a day could turn white then orange again | `onSelect` rebuilt the whole list from the rendered `selected` prop, and the page replaced state with that array | Toggle only the tapped day with `setSpecificDates(prev => toggleIsoDate(prev, day))`; the calendar stays controlled by that state. Slowed-render E2E covers select and deselect | AWA-67
- 2026-10-03 | Tapping previous or next month within 700ms of a day tap did nothing | The touch suppress listener stopped every click in the calendar, including month navigation | Swallow a compatibility click only when `closest("button[data-day]")` hits a day button; month nav and other buttons pass through. Mobile E2E touches a day then clicks next and previous month within 300ms | AWA-68
- 2026-10-03 | A fast adjacent tap on the create-page specific-dates calendar reselected the first day and skipped the second | iOS Safari delivers the second touch's compatibility click (`detail=2`) and dblclick to the first cell; state, DOM, and paint already matched | Touch and pen toggle the pointerdown day once on pointerup and swallow non-keyboard calendar clicks for ~700ms, including a click that arrives after the next pointerdown. A click with detail 0 (Enter/Space) is not swallowed. Mouse clicks outside that window, and keyboard, stay on react-day-picker's click path. Range mode is unchanged | AWA-67

## Promoted

After an entry is promoted into `AGENTS.md`, `docs/quality-gate.md`, or a test, leave a one-line pointer here. Do not paste the history back into those files.

## Archive

Retired entries belong here. When this section grows, move them to `docs/memory-archive.md`.
