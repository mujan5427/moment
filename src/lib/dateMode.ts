// Convert between a continuous create-page range and a specific-date list.
//
// Calendar days are local `YYYY-MM-DD` strings via `toLocalYmd` / `fromLocalYmd`.
// Do not use `toISOString()` here: in Asia/Taipei, local midnight is the
// previous UTC day.

import { fromLocalYmd, toLocalYmd } from "./localYmd.ts";

export type CreateDateMode = "range" | "dates";

/** Every local calendar day in `[start, end]`, inclusive, ascending. */
export function expandRangeToDates(start: string, end: string): string[] {
  const [from, to] = start <= end ? [start, end] : [end, start];
  const days: string[] = [];
  const cursor = fromLocalYmd(from);
  const endTime = fromLocalYmd(to).getTime();
  while (cursor.getTime() <= endTime) {
    days.push(toLocalYmd(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

/**
 * Earliest and latest selected day. Empty input cannot form a range.
 * String order matches calendar order for `YYYY-MM-DD`.
 */
export function datesToRange(
  dates: readonly string[],
): { start: string; end: string } | null {
  if (dates.length === 0) return null;
  let start = dates[0]!;
  let end = dates[0]!;
  for (const date of dates) {
    if (date < start) start = date;
    if (date > end) end = date;
  }
  return { start, end };
}
