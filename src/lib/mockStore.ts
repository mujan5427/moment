// Client-side mock backend for local demos when no database is configured.
//
// Enabled by setting `NEXT_PUBLIC_MOMENT_MOCK=1`. State lives in
// `localStorage` under a single key so it survives reloads within a browser
// but is scoped to that browser (which mimics the "no-auth, keep the link"
// model well enough for smoke testing).
//
// Shape mirrors the real API DTOs in `schemas.ts` so switching between the
// mock and a real backend is a one-line change in `api.ts`.

import type {
  CreateMomentInput,
  IntersectionEntry,
  Moment,
  Participant,
  SubmitAvailabilityInput,
} from "./schemas";

const STORAGE_KEY = "moment.mock.v1";

interface MockParticipant extends Participant {
  momentId: string;
  createdAt: string;
}

interface MockData {
  moments: Record<string, Moment & { participantIds: string[] }>; // keyed by token
  participants: Record<string, MockParticipant>; // keyed by participantId
}

function emptyData(): MockData {
  return { moments: {}, participants: {} };
}

function load(): MockData {
  if (typeof window === "undefined") return emptyData();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyData();
    return JSON.parse(raw) as MockData;
  } catch {
    return emptyData();
  }
}

function save(data: MockData) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function randomId(): string {
  // Small non-cryptographic id for the mock only. Real IDs come from the DB.
  return Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 6);
}

function randomToken(): string {
  return randomId() + randomId();
}

export const mockApi = {
  createMoment(input: CreateMomentInput): Moment {
    const data = load();
    const token = randomToken();
    const moment: Moment & { participantIds: string[] } = {
      id: randomId(),
      title: input.title,
      dateStart: input.dateStart,
      dateEnd: input.dateEnd,
      token,
      createdAt: new Date().toISOString(),
      participantIds: [],
    };
    data.moments[token] = moment;
    save(data);
    const { participantIds: _ignore, ...pub } = moment;
    void _ignore;
    return pub;
  },

  getMoment(token: string): Moment {
    const data = load();
    const m = data.moments[token];
    if (!m) throw new Error("Moment not found");
    const { participantIds: _ignore, ...pub } = m;
    void _ignore;
    return pub;
  },

  getParticipant(token: string, participantId: string): Participant {
    const data = load();
    const p = data.participants[participantId];
    if (!p) throw new Error("Participant not found");
    const moment = data.moments[token];
    if (!moment || p.momentId !== moment.id) throw new Error("Participant not found");
    return { id: p.id, displayName: p.displayName, dates: p.dates };
  },

  submitAvailability(token: string, input: SubmitAvailabilityInput): Participant {
    const data = load();
    const moment = data.moments[token];
    if (!moment) throw new Error("Moment not found");

    const dedupedDates = Array.from(new Set(input.dates)).sort();
    const filtered = dedupedDates.filter(
      (d) => d >= moment.dateStart && d <= moment.dateEnd,
    );

    let participantId = input.participantId;
    if (participantId && data.participants[participantId]) {
      const existing = data.participants[participantId];
      existing.displayName = input.displayName.trim();
      existing.dates = filtered;
    } else {
      participantId = randomId();
      const p: MockParticipant = {
        id: participantId,
        momentId: moment.id,
        displayName: input.displayName.trim(),
        dates: filtered,
        createdAt: new Date().toISOString(),
      };
      data.participants[participantId] = p;
      moment.participantIds.push(participantId);
    }

    save(data);
    const p = data.participants[participantId]!;
    return { id: p.id, displayName: p.displayName, dates: p.dates };
  },

  getIntersection(token: string): { total: number; entries: IntersectionEntry[] } {
    const data = load();
    const moment = data.moments[token];
    if (!moment) throw new Error("Moment not found");

    const participants = moment.participantIds
      .map((id) => data.participants[id])
      .filter((p): p is MockParticipant => Boolean(p));
    const total = participants.length;

    const byDate = new Map<string, string[]>();
    for (const p of participants) {
      for (const d of p.dates) {
        const arr = byDate.get(d) ?? [];
        arr.push(p.displayName);
        byDate.set(d, arr);
      }
    }

    const entries: IntersectionEntry[] = Array.from(byDate.entries())
      .map(([date, voters]) => {
        voters.sort((a, b) => a.localeCompare(b));
        const voterSet = new Set(voters);
        const nonVoters = participants
          .filter((p) => !voterSet.has(p.displayName))
          .map((p) => p.displayName)
          .sort((a, b) => a.localeCompare(b));
        return {
          date,
          count: voters.length,
          total,
          isUnanimous: total > 0 && voters.length === total,
          voters,
          nonVoters,
        };
      })
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

    return { total, entries };
  },
};
