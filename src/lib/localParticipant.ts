// Persist "who am I on this moment" locally, keyed by invite token.
//
// The MVP has no auth: when someone submits their availability, we save the
// server-issued participant id in `localStorage` so returning to the same
// `/m/:token` in the same browser lets us re-hydrate their submission and
// let them edit it.

const KEY = "moment.participants.v1";

type Map = Record<string, string>; // token -> participantId

function read(): Map {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Map;
  } catch {
    return {};
  }
}

function write(map: Map) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(map));
}

export function getLocalParticipantId(token: string): string | null {
  return read()[token] ?? null;
}

export function setLocalParticipantId(token: string, participantId: string): void {
  const map = read();
  map[token] = participantId;
  write(map);
}

export function clearLocalParticipantId(token: string): void {
  const map = read();
  delete map[token];
  write(map);
}
