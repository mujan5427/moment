// Prisma serializers. All dates cross the API boundary as `YYYY-MM-DD`.

import type { IsoDate } from "./date";
import { utcDateToIso } from "./date";

export function dateToIso(d: Date): IsoDate {
  // Prisma returns `@db.Date` values as `Date` objects at UTC midnight.
  return utcDateToIso(d);
}

export function isoToDate(iso: IsoDate): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
