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
