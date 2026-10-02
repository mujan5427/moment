// Date-only helpers used by the Moment APIs.
//
// Prisma columns typed `@db.Date` are stored as calendar dates (no time zone).
// To avoid TZ drift, all date values that we hand to Prisma are `Date` objects
// pinned to UTC midnight of the intended calendar day, and every date we
// return over the wire is a `YYYY-MM-DD` string.

// Parse a `YYYY-MM-DD` string into a Date at UTC midnight. Assumes the input
// has already been validated (see `isoDateString`).
export function parseIsoDate(value: string): Date {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

// Format a Date as `YYYY-MM-DD` using its UTC components. Prisma returns
// `@db.Date` values as `Date` objects fixed at UTC midnight, so this yields
// the original calendar date.
export function formatIsoDate(value: Date): string {
  const y = value.getUTCFullYear().toString().padStart(4, "0");
  const m = (value.getUTCMonth() + 1).toString().padStart(2, "0");
  const d = value.getUTCDate().toString().padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Enumerate every calendar date in `[start, end]` inclusive as UTC-midnight
// Date objects.
export function eachDateInclusive(start: Date, end: Date): Date[] {
  const dates: Date[] = [];
  const cursor = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()),
  );
  const stop = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  while (cursor.getTime() <= stop) {
    dates.push(new Date(cursor.getTime()));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

// Whether `value` sits within `[start, end]` inclusive at day precision.
export function isDateInRange(value: Date, start: Date, end: Date): boolean {
  const v = Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
  const s = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
  const e = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  return v >= s && v <= e;
}

export type DateMode = "range" | "dates";

const MS_PER_DAY = 86_400_000;

// Inclusive day count of `[startIso, endIso]`. Returns 0 when start is after end.
export function inclusiveDayCount(startIso: string, endIso: string): number {
  const start = parseIsoDate(startIso).getTime();
  const end = parseIsoDate(endIso).getTime();
  if (end < start) return 0;
  return Math.round((end - start) / MS_PER_DAY) + 1;
}

// Dedupe and sort `YYYY-MM-DD` strings. Lexicographic order is chronological.
export function normalizeIsoDates(dates: readonly string[]): string[] {
  return Array.from(new Set(dates)).sort();
}

// Shared ceiling for range and dates mode.
//
// Range create accepts any inclusive span of real calendar days. There is
// no maximum span and no maximum day count; the votable-day count of a
// range is that inclusive length. Dates mode calls this with the inclusive
// span from the earliest candidate to the latest, and the unique candidate
// count. Both stay unbounded. The only rejection is a non-positive span or
// count, which range mode already excludes via `date_start <= date_end`.
export function ensureWithinMomentDateLimits(spanDays: number, count: number): void {
  if (spanDays < 1 || count < 1) {
    throw new Error("moment date span and count must be at least 1");
  }
}

export const OUT_OF_RANGE_DATE_MESSAGE =
  "one or more dates fall outside the moment date range";

export const NON_CANDIDATE_DATE_MESSAGE =
  "one or more dates are not candidate dates";

// `null` in range mode: the votable days are the inclusive span, not a list.
// Dates mode returns the sorted unique candidates.
export function candidateDatesForResponse(
  dateMode: DateMode,
  candidateDates: readonly string[],
): string[] | null {
  if (dateMode === "range") return null;
  return normalizeIsoDates(candidateDates);
}

// Calendar scored by GET /api/invite/:token/intersection.
export function calendarDatesForMoment(input: {
  dateMode: DateMode;
  dateStart: Date;
  dateEnd: Date;
  candidateDates: readonly string[];
}): string[] {
  if (input.dateMode === "dates") {
    return normalizeIsoDates(input.candidateDates);
  }
  return eachDateInclusive(input.dateStart, input.dateEnd).map(formatIsoDate);
}

// Range mode: a date outside [dateStart, dateEnd].
// Dates mode: a date that is not a candidate (including gaps inside the span).
export function availabilityRejectionMessage(input: {
  dateMode: DateMode;
  submitted: readonly string[];
  dateStart: Date;
  dateEnd: Date;
  candidateDates: readonly string[];
}): string | null {
  if (input.dateMode === "dates") {
    const allowed = new Set(input.candidateDates);
    for (const date of input.submitted) {
      if (!allowed.has(date)) return NON_CANDIDATE_DATE_MESSAGE;
    }
    return null;
  }

  for (const date of input.submitted) {
    if (!isDateInRange(parseIsoDate(date), input.dateStart, input.dateEnd)) {
      return OUT_OF_RANGE_DATE_MESSAGE;
    }
  }
  return null;
}
