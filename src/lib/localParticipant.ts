// Persist "who am I on this moment" locally, keyed by invite token.
//
// The MVP has no auth and no `GET /api/invite/:token/participants/:id`
// endpoint, so when someone submits their availability we cache their full
// submission in `localStorage`. Coming back to the same `/m/:token` in the
// same browser lets us rehydrate the form and treat the visitor as a
// returning voter.
//
// The AWA-35 backend upserts a Participant by `(momentId, displayName)`,
// so re-submitting with the same `displayName` updates the same server-side
// row.

const KEY = "moment.participants.v1";

export interface LocalParticipant {
  participantId: string;
  displayName: string;
  dates: string[]; // YYYY-MM-DD
}

type Map = Record<string, LocalParticipant>;

function read(): Map {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    // Best-effort validation — ignore anything shaped unexpectedly.
    if (parsed && typeof parsed === "object") {
      const out: Map = {};
      for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
        if (
          v &&
          typeof v === "object" &&
          typeof (v as LocalParticipant).participantId === "string" &&
          typeof (v as LocalParticipant).displayName === "string" &&
          Array.isArray((v as LocalParticipant).dates)
        ) {
          out[k] = v as LocalParticipant;
        }
      }
      return out;
    }
    return {};
  } catch {
    return {};
  }
}

function write(map: Map) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(map));
}

export function getLocalParticipant(token: string): LocalParticipant | null {
  return read()[token] ?? null;
}

export function setLocalParticipant(
  token: string,
  participant: LocalParticipant,
): void {
  const map = read();
  map[token] = participant;
  write(map);
}

export function clearLocalParticipant(token: string): void {
  const map = read();
  delete map[token];
  write(map);
}
