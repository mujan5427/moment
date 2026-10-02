// Calendar days as `YYYY-MM-DD`, built from the Date's local year/month/day.
//
// Do not use `toISOString()` (or any UTC conversion) here. In time zones ahead
// of UTC, local midnight is the previous UTC date, so an ISO string is a day
// early. These helpers are the only conversion the create-page calendar uses.

const YMD = /^(\d{4})-(\d{2})-(\d{2})$/;

export type DatePickerMode = "range" | "multiple";

/** Value shape for a date picker mode. Multiple is a list of calendar days. */
export type DatePickerSelection<M extends DatePickerMode> = M extends "range"
  ? { start: string; end: string }
  : M extends "multiple"
    ? string[]
    : never;

export function toLocalYmd(date: Date): string {
  const year = date.getFullYear().toString().padStart(4, "0");
  const month = (date.getMonth() + 1).toString().padStart(2, "0");
  const day = date.getDate().toString().padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Local midnight for a `YYYY-MM-DD` string. */
export function fromLocalYmd(value: string): Date {
  const match = YMD.exec(value);
  if (!match) {
    throw new Error(`expected YYYY-MM-DD, received ${JSON.stringify(value)}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(year, month - 1, day);
}

/**
 * Toggle one calendar day in a selection.
 * The result is unique and ascending. The input array is not mutated.
 * Call this from a functional state update so a tap uses the latest list,
 * not a full array computed from a stale calendar render.
 */
export function toggleIsoDate(dates: readonly string[], day: string): string[] {
  const next = new Set(dates);
  if (next.has(day)) next.delete(day);
  else next.add(day);
  return [...next].sort();
}

/** Multiple-mode selection: local calendar days, unique and ascending. */
export function multipleDatesToYmd(dates: readonly Date[] | undefined): string[] {
  const days = new Set<string>();
  for (const date of dates ?? []) {
    days.add(toLocalYmd(date));
  }
  return [...days].sort();
}

export function ymdToDates(values: readonly string[]): Date[] {
  return values.map(fromLocalYmd);
}

/**
 * Commit a range only when both ends exist. Incomplete picks return undefined
 * so the draft keeps the previous range until the user taps the end day.
 */
export function rangeToYmd(
  range: { from?: Date | undefined; to?: Date | undefined } | undefined,
): { start: string; end: string } | undefined {
  if (!range?.from || !range.to) return undefined;
  const start = toLocalYmd(range.from);
  const end = toLocalYmd(range.to);
  if (start <= end) return { start, end };
  return { start: end, end: start };
}

export function ymdToRange(value: { start: string; end: string }): {
  from: Date;
  to: Date;
} {
  if (value.start <= value.end) {
    return { from: fromLocalYmd(value.start), to: fromLocalYmd(value.end) };
  }
  return { from: fromLocalYmd(value.end), to: fromLocalYmd(value.start) };
}
