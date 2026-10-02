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

import { assertSafeTargets } from "./smoke-targets.mjs";

export { assertSafeTargets, SmokeConfigError } from "./smoke-targets.mjs";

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

function expectError(step, res, code) {
  if (res.json?.error !== code) {
    throw new Error(`${step}: expected error ${code} (${snippet(res)})`);
  }
}

async function requestRaw(base, method, path, body) {
  const url = new URL(path, base.endsWith("/") ? base : `${base}/`);
  const response = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body,
    signal: AbortSignal.timeout(20_000),
  });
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
  if (!inviteUrl.includes(`/m/${token}`)) {
    throw new Error(`create moment: invite_url missing token (${snippet(created)})`);
  }

  const loaded = await request(base, "GET", `/api/invite/${token}`);
  expectStatus("get moment", loaded, 200);
  if (
    loaded.json?.title !== title ||
    loaded.json?.date_mode !== "range" ||
    loaded.json?.dates !== null ||
    loaded.json?.date_start !== "2026-10-01" ||
    loaded.json?.date_end !== "2026-10-07"
  ) {
    throw new Error(`get moment: payload mismatch (${snippet(loaded)})`);
  }

  const empty = await request(base, "GET", `/api/invite/${token}/intersection`);
  expectStatus("empty intersection", empty, 200);
  if (!Array.isArray(empty.json?.dates) || empty.json.dates.length !== 7) {
    throw new Error(`empty intersection: expected 7 days (${snippet(empty)})`);
  }
  if (empty.json.dates[0]?.date !== "2026-10-01" || empty.json.dates[6]?.date !== "2026-10-07") {
    throw new Error(`empty intersection: expected the inclusive range (${snippet(empty)})`);
  }
  for (const row of empty.json.dates) {
    if (row.count !== 0 || row.total !== 0 || row.isUnanimous !== false) {
      throw new Error(`empty intersection: ${row.date} should be zeroed (${JSON.stringify(row)})`);
    }
  }

  const badJson = await requestRaw(base, "POST", "/api/moments", "not-json");
  expectStatus("create invalid JSON", badJson, 400);
  expectError("create invalid JSON", badJson, "invalid_request");

  const inverted = await request(base, "POST", "/api/moments", {
    title: `${title} inverted`,
    date_start: "2026-10-07",
    date_end: "2026-10-01",
  });
  expectStatus("create inverted range", inverted, 400);
  expectError("create inverted range", inverted, "invalid_request");

  const impossible = await request(base, "POST", "/api/moments", {
    title: `${title} impossible`,
    date_start: "2026-02-31",
    date_end: "2026-03-01",
  });
  expectStatus("create impossible date", impossible, 400);

  const blankTitle = await request(base, "POST", "/api/moments", {
    title: "   ",
    date_start: "2026-10-01",
    date_end: "2026-10-07",
  });
  expectStatus("create blank title", blankTitle, 400);

  const missingMoment = await request(base, "GET", "/api/invite/smoke-token-does-not-exist");
  expectStatus("unknown invite", missingMoment, 404);
  expectError("unknown invite", missingMoment, "moment_not_found");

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
  expectError("out-of-range date", outOfRange, "invalid_request");
  if (outOfRange.json?.message !== "one or more dates fall outside the moment date range") {
    throw new Error(`out-of-range date: message mismatch (${snippet(outOfRange)})`);
  }

  const unknown = await request(
    base,
    "GET",
    "/api/invite/smoke-token-does-not-exist/intersection",
  );
  expectStatus("unknown token", unknown, 404);
  expectError("unknown token", unknown, "moment_not_found");

  const unknownPut = await request(base, "PUT", "/api/invite/smoke-token-does-not-exist/availability", {
    display_name: "Cy",
    dates: ["2026-10-02"],
  });
  expectStatus("availability unknown token", unknownPut, 404);
  expectError("availability unknown token", unknownPut, "moment_not_found");

  const badAvailability = await requestRaw(
    base,
    "PUT",
    `/api/invite/${token}/availability`,
    "{",
  );
  expectStatus("availability invalid JSON", badAvailability, 400);

  const emptyDates = await request(base, "PUT", `/api/invite/${token}/availability`, {
    display_name: "Cy",
    dates: [],
  });
  expectStatus("empty dates", emptyDates, 400);

  const missingParticipant = await request(base, "PUT", `/api/invite/${token}/availability`, {
    participant_id: "participant-does-not-exist",
    display_name: "Cy",
    dates: ["2026-10-02"],
  });
  expectStatus("unknown participant", missingParticipant, 404);
  expectError("unknown participant", missingParticipant, "participant_not_found");

  const adaId = ada.json.participant_id;
  const edited = await request(base, "PUT", `/api/invite/${token}/availability`, {
    participant_id: adaId,
    display_name: "Ada",
    dates: ["2026-10-02", "2026-10-02"],
  });
  expectStatus("edit Ada", edited, 200);
  if (edited.json?.participant_id !== adaId) {
    throw new Error(`edit Ada: participant_id changed (${snippet(edited)})`);
  }

  const afterEdit = await request(base, "GET", `/api/invite/${token}/intersection`);
  expectStatus("intersection after edit", afterEdit, 200);
  const editedByDate = new Map((afterEdit.json?.dates ?? []).map((row) => [row.date, row]));
  const oct2 = editedByDate.get("2026-10-02");
  const oct3 = editedByDate.get("2026-10-03");
  const oct4 = editedByDate.get("2026-10-04");
  if (!oct2?.isUnanimous || oct2.count !== 2) {
    throw new Error(`edit Ada: 2026-10-02 should stay unanimous (${JSON.stringify(oct2)})`);
  }
  if (!oct3 || oct3.isUnanimous || oct3.count !== 1 || !oct3.voters?.includes("Bo")) {
    throw new Error(`edit Ada: 2026-10-03 should be Bo only (${JSON.stringify(oct3)})`);
  }
  if (!oct4 || oct4.count !== 0 || oct4.voters?.length) {
    throw new Error(`edit Ada: 2026-10-04 should be empty (${JSON.stringify(oct4)})`);
  }

  const renameClash = await request(base, "PUT", `/api/invite/${token}/availability`, {
    participant_id: adaId,
    display_name: "Bo",
    dates: ["2026-10-02"],
  });
  expectStatus("rename into taken name", renameClash, 409);
  expectError("rename into taken name", renameClash, "display_name_taken");

  const bounds = await request(base, "PUT", `/api/invite/${token}/availability`, {
    display_name: "  Cy  ",
    dates: ["2026-10-01", "2026-10-07"],
  });
  expectStatus("boundary dates", bounds, 200);

  const dayBefore = await request(base, "PUT", `/api/invite/${token}/availability`, {
    display_name: "Dee",
    dates: ["2026-09-30"],
  });
  expectStatus("day before range", dayBefore, 400);

  await runDatesModeFlow(base, title);

  const health = await request(base, "GET", "/api/health");
  expectStatus("health", health, 200);
  if (health.json?.ok !== true) {
    throw new Error(`health: expected ok true (${snippet(health)})`);
  }

  console.log(`api-smoke: ok (${title})`);
}

/**
 * Dates-mode moment: candidates only, non-candidate votes rejected.
 * @param {string} base
 * @param {string} title
 */
async function runDatesModeFlow(base, title) {
  const rawDates = ["2026-11-10", "2026-11-01", "2026-11-10", "2026-11-05"];
  const candidates = ["2026-11-01", "2026-11-05", "2026-11-10"];
  const gap = "2026-11-03";

  const created = await request(base, "POST", "/api/moments", {
    title: `${title} dates`,
    date_mode: "dates",
    dates: rawDates,
  });
  expectStatus("create dates moment", created, 201);
  const token = created.json?.invite_token;
  if (typeof token !== "string" || token.length === 0) {
    throw new Error(`create dates moment: response missing invite_token (${snippet(created)})`);
  }

  const loaded = await request(base, "GET", `/api/invite/${token}`);
  expectStatus("get dates moment", loaded, 200);
  if (loaded.json?.date_mode !== "dates") {
    throw new Error(`get dates moment: date_mode mismatch (${snippet(loaded)})`);
  }
  if (loaded.json?.date_start !== "2026-11-01" || loaded.json?.date_end !== "2026-11-10") {
    throw new Error(`get dates moment: bounding window mismatch (${snippet(loaded)})`);
  }
  if (JSON.stringify(loaded.json?.dates) !== JSON.stringify(candidates)) {
    throw new Error(`get dates moment: candidates mismatch (${snippet(loaded)})`);
  }

  const empty = await request(base, "GET", `/api/invite/${token}/intersection`);
  expectStatus("empty dates intersection", empty, 200);
  if (JSON.stringify((empty.json?.dates ?? []).map((row) => row.date)) !== JSON.stringify(candidates)) {
    throw new Error(`empty dates intersection: expected only candidates (${snippet(empty)})`);
  }
  for (const row of empty.json.dates) {
    if (row.count !== 0 || row.total !== 0 || row.isUnanimous !== false) {
      throw new Error(`empty dates intersection: ${row.date} should be zeroed (${JSON.stringify(row)})`);
    }
  }

  const ada = await request(base, "PUT", `/api/invite/${token}/availability`, {
    display_name: "Ada",
    dates: ["2026-11-01", "2026-11-10"],
  });
  expectStatus("dates submit Ada", ada, 200);
  if (typeof ada.json?.participant_id !== "string") {
    throw new Error(`dates submit Ada: response missing participant_id (${snippet(ada)})`);
  }

  const bo = await request(base, "PUT", `/api/invite/${token}/availability`, {
    display_name: "Bo",
    dates: ["2026-11-01"],
  });
  expectStatus("dates submit Bo", bo, 200);

  const intersection = await request(base, "GET", `/api/invite/${token}/intersection`);
  expectStatus("dates intersection", intersection, 200);
  const rows = intersection.json?.dates;
  if (!Array.isArray(rows) || rows.length !== candidates.length) {
    throw new Error(`dates intersection: expected only candidates (${snippet(intersection)})`);
  }
  const byDate = new Map(rows.map((row) => [row.date, row]));
  for (const day of candidates) {
    if (!byDate.has(day)) {
      throw new Error(`dates intersection: missing candidate ${day} (${snippet(intersection)})`);
    }
  }
  if (byDate.has(gap)) {
    throw new Error(`dates intersection: gap day ${gap} must be omitted (${snippet(intersection)})`);
  }
  const shared = byDate.get("2026-11-01");
  if (!shared?.isUnanimous || shared.count !== 2 || shared.total !== 2) {
    throw new Error(`dates intersection: 2026-11-01 should be unanimous (${JSON.stringify(shared)})`);
  }
  const onlyAda = byDate.get("2026-11-10");
  if (!onlyAda || onlyAda.isUnanimous || onlyAda.count !== 1 || !onlyAda.voters?.includes("Ada")) {
    throw new Error(`dates intersection: 2026-11-10 should be Ada only (${JSON.stringify(onlyAda)})`);
  }
  const quiet = byDate.get("2026-11-05");
  if (!quiet || quiet.count !== 0 || quiet.voters?.length) {
    throw new Error(`dates intersection: 2026-11-05 should be empty (${JSON.stringify(quiet)})`);
  }

  const beforeReject = JSON.stringify(rows);
  const gapVote = await request(base, "PUT", `/api/invite/${token}/availability`, {
    display_name: "Cy",
    dates: ["2026-11-01", gap],
  });
  expectStatus("non-candidate date", gapVote, 400);
  expectError("non-candidate date", gapVote, "invalid_request");
  if (gapVote.json?.message !== "one or more dates are not candidate dates") {
    throw new Error(`non-candidate date: message mismatch (${snippet(gapVote)})`);
  }

  const outside = await request(base, "PUT", `/api/invite/${token}/availability`, {
    display_name: "Cy",
    dates: ["2026-12-01"],
  });
  expectStatus("dates outside span", outside, 400);
  expectError("dates outside span", outside, "invalid_request");
  if (outside.json?.message !== "one or more dates are not candidate dates") {
    throw new Error(`dates outside span: message mismatch (${snippet(outside)})`);
  }

  const afterReject = await request(base, "GET", `/api/invite/${token}/intersection`);
  expectStatus("dates intersection after reject", afterReject, 200);
  if (JSON.stringify(afterReject.json?.dates) !== beforeReject) {
    throw new Error(`non-candidate vote must not change intersection (${snippet(afterReject)})`);
  }

  const duplicate = await request(base, "PUT", `/api/invite/${token}/availability`, {
    display_name: "Ada",
    dates: ["2026-11-01"],
  });
  expectStatus("dates duplicate display_name", duplicate, 409);
  expectError("dates duplicate display_name", duplicate, "display_name_taken");

  const adaId = ada.json.participant_id;
  const edited = await request(base, "PUT", `/api/invite/${token}/availability`, {
    participant_id: adaId,
    display_name: "Ada",
    dates: ["2026-11-05"],
  });
  expectStatus("dates edit Ada", edited, 200);
  if (edited.json?.participant_id !== adaId) {
    throw new Error(`dates edit Ada: participant_id changed (${snippet(edited)})`);
  }

  const afterEdit = await request(base, "GET", `/api/invite/${token}/intersection`);
  expectStatus("dates intersection after edit", afterEdit, 200);
  const editedByDate = new Map((afterEdit.json?.dates ?? []).map((row) => [row.date, row]));
  if (editedByDate.size !== candidates.length || editedByDate.has(gap)) {
    throw new Error(`dates intersection after edit: candidate set changed (${snippet(afterEdit)})`);
  }
  const nov1 = editedByDate.get("2026-11-01");
  const nov5 = editedByDate.get("2026-11-05");
  if (!nov1 || nov1.count !== 1 || !nov1.voters?.includes("Bo") || nov1.voters?.includes("Ada")) {
    throw new Error(`dates edit Ada: 2026-11-01 should be Bo only (${JSON.stringify(nov1)})`);
  }
  if (!nov5 || nov5.count !== 1 || !nov5.voters?.includes("Ada")) {
    throw new Error(`dates edit Ada: 2026-11-05 should be Ada only (${JSON.stringify(nov5)})`);
  }

  const renameClash = await request(base, "PUT", `/api/invite/${token}/availability`, {
    participant_id: adaId,
    display_name: "Bo",
    dates: ["2026-11-05"],
  });
  expectStatus("dates rename into taken name", renameClash, 409);
  expectError("dates rename into taken name", renameClash, "display_name_taken");

  const emptyDates = await request(base, "POST", "/api/moments", {
    title: `${title} dates empty`,
    date_mode: "dates",
    dates: [],
  });
  expectStatus("create empty dates", emptyDates, 400);
  expectError("create empty dates", emptyDates, "invalid_request");

  const explicitRange = await request(base, "POST", "/api/moments", {
    title: `${title} explicit range`,
    date_mode: "range",
    date_start: "2026-10-01",
    date_end: "2026-10-03",
  });
  expectStatus("create explicit range", explicitRange, 201);
  const rangeToken = explicitRange.json?.invite_token;
  const explicitLoaded = await request(base, "GET", `/api/invite/${rangeToken}`);
  expectStatus("get explicit range", explicitLoaded, 200);
  if (explicitLoaded.json?.date_mode !== "range" || explicitLoaded.json?.dates !== null) {
    throw new Error(`get explicit range: expected range with null dates (${snippet(explicitLoaded)})`);
  }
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
