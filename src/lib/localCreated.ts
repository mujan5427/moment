// Same-device bridge for a future claim flow. Records Moments this browser
// created so a later login can batch-claim them. Not ownership proof.
// Separate from `moment.participants.v1`.

const KEY = "moment.created.v1";

export interface LocalCreated {
  momentId: string;
  inviteToken: string;
  title?: string;
  createdAt: string;
}

type Store = Record<string, LocalCreated>;

function isLocalCreated(value: unknown): value is LocalCreated {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  if (typeof row.momentId !== "string" || row.momentId.length === 0) return false;
  if (typeof row.inviteToken !== "string" || row.inviteToken.length === 0) {
    return false;
  }
  if (typeof row.createdAt !== "string" || row.createdAt.length === 0) return false;
  if (row.title !== undefined && typeof row.title !== "string") return false;
  return true;
}

function read(): Store {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Store = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (isLocalCreated(value) && value.momentId === key) {
        out[key] = value;
      }
    }
    return out;
  } catch {
    return {};
  }
}

function write(store: Store) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(store));
}

export function listLocalCreated(): LocalCreated[] {
  return Object.values(read());
}

/** Insert or replace the row for `entry.momentId`. Never stacks duplicates. */
export function addLocalCreated(entry: LocalCreated): void {
  if (!isLocalCreated(entry)) return;
  const store = read();
  store[entry.momentId] = entry;
  write(store);
}

export function clearLocalCreated(momentId: string): void {
  const store = read();
  delete store[momentId];
  write(store);
}
