// Date-only helpers.
//
// The MVP is date-only: all dates cross the API boundary as `YYYY-MM-DD`
// strings and are treated as calendar days with no timezone. To avoid TZ
// drift we never construct `Date` objects for storage — we only use them
// locally to walk month grids, and always through the "UTC" constructors.

export type IsoDate = string; // "YYYY-MM-DD"

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: unknown): value is IsoDate {
  return typeof value === "string" && ISO_DATE.test(value);
}

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function toIsoDate(y: number, m1: number, d: number): IsoDate {
  return `${y}-${pad2(m1)}-${pad2(d)}`;
}

export function parseIsoDate(iso: IsoDate): { y: number; m1: number; d: number } {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m1: m, d };
}

/** Returns a UTC-anchored Date so day math is stable across timezones. */
export function isoToUtcDate(iso: IsoDate): Date {
  const { y, m1, d } = parseIsoDate(iso);
  return new Date(Date.UTC(y, m1 - 1, d));
}

export function utcDateToIso(d: Date): IsoDate {
  return toIsoDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function addDaysIso(iso: IsoDate, days: number): IsoDate {
  const d = isoToUtcDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return utcDateToIso(d);
}

export function compareIso(a: IsoDate, b: IsoDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function isBetweenIso(iso: IsoDate, start: IsoDate, end: IsoDate): boolean {
  return compareIso(iso, start) >= 0 && compareIso(iso, end) <= 0;
}

/** Inclusive range of ISO dates. */
export function rangeIso(start: IsoDate, end: IsoDate): IsoDate[] {
  const out: IsoDate[] = [];
  let cur = start;
  while (compareIso(cur, end) <= 0) {
    out.push(cur);
    cur = addDaysIso(cur, 1);
  }
  return out;
}

export function todayIso(): IsoDate {
  const d = new Date();
  // Local calendar day is what a user expects for "today".
  return toIsoDate(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

/** `{ year, month1 }` for the month containing `iso`. */
export function monthOf(iso: IsoDate): { year: number; month1: number } {
  const { y, m1 } = parseIsoDate(iso);
  return { year: y, month1: m1 };
}

export function firstOfMonth(year: number, month1: number): IsoDate {
  return toIsoDate(year, month1, 1);
}

export function lastOfMonth(year: number, month1: number): IsoDate {
  // Day 0 of next month = last day of this month, computed in UTC.
  const d = new Date(Date.UTC(year, month1, 0));
  return utcDateToIso(d);
}

export function addMonths(year: number, month1: number, delta: number): { year: number; month1: number } {
  const totalIndex = (year * 12 + (month1 - 1)) + delta;
  const y = Math.floor(totalIndex / 12);
  const m1 = (totalIndex % 12 + 12) % 12 + 1;
  return { year: y, month1: m1 };
}

export interface MonthGridCell {
  iso: IsoDate;
  day: number;
  inMonth: boolean;
}

/**
 * 6x7 grid for a calendar month, starting Sunday (weekStartsOn=0) or
 * Monday (weekStartsOn=1). Cells outside the target month are still real
 * ISO dates so we can style them muted.
 */
export function monthGrid(
  year: number,
  month1: number,
  weekStartsOn: 0 | 1 = 0,
): MonthGridCell[] {
  const firstIso = firstOfMonth(year, month1);
  const firstDate = isoToUtcDate(firstIso);
  const dow = firstDate.getUTCDay(); // 0..6, Sunday=0
  const offset = (dow - weekStartsOn + 7) % 7;
  const gridStartIso = addDaysIso(firstIso, -offset);

  const cells: MonthGridCell[] = [];
  for (let i = 0; i < 42; i++) {
    const iso = addDaysIso(gridStartIso, i);
    const { m1 } = parseIsoDate(iso);
    cells.push({ iso, day: Number(iso.slice(8, 10)), inMonth: m1 === month1 });
  }
  return cells;
}

function toBcp47(locale: string): string {
  return locale === "zh-tw" ? "zh-TW" : "en-US";
}

/** Sunday-first short weekday labels for the given UI locale. */
export function weekdayLabels(locale: string): string[] {
  const fmt = new Intl.DateTimeFormat(toBcp47(locale), {
    weekday: "short",
    timeZone: "UTC",
  });
  // 2023-01-01 is a Sunday.
  return Array.from({ length: 7 }, (_, i) =>
    fmt.format(new Date(Date.UTC(2023, 0, 1 + i))),
  );
}

export function monthLabel(
  year: number,
  month1: number,
  locale: string,
): string {
  return new Intl.DateTimeFormat(toBcp47(locale), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month1 - 1, 1)));
}

/** Human-friendly short date (no year), localized. */
export function formatShortDate(iso: IsoDate, locale: string): string {
  return new Intl.DateTimeFormat(toBcp47(locale), {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(isoToUtcDate(iso));
}

/** Long date including year, localized. */
export function formatLongDate(iso: IsoDate, locale: string): string {
  return new Intl.DateTimeFormat(toBcp47(locale), {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(isoToUtcDate(iso));
}
