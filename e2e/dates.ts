import type { Page } from "@playwright/test";

/**
 * Playwright pins the browser timezone to UTC, so the UTC calendar day is the
 * app's local "today". Built from UTC year/month/day, not `toISOString()`.
 */
function utcYmd(date: Date): string {
  const year = date.getUTCFullYear().toString().padStart(4, "0");
  const month = (date.getUTCMonth() + 1).toString().padStart(2, "0");
  const day = date.getUTCDate().toString().padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return utcYmd(date);
}

export const TODAY = utcYmd(new Date());

/** Local calendar date matching the pinned browser clock. */
export function pinnedTodayDate(): Date {
  const [year, month, day] = TODAY.split("-").map(Number);
  return new Date(year!, month! - 1, day);
}

/** First selectable day (today). Earlier days are disabled on the create calendar. */
export const START = TODAY;
export const END = addDays(TODAY, 6);
export const SHARED = [addDays(TODAY, 1), addDays(TODAY, 2)] as const;
export const ONLY_ADA = addDays(TODAY, 3);
export const FIRST = addDays(TODAY, 1);
export const NEXT = [addDays(TODAY, 4), addDays(TODAY, 5)] as const;
export const OUTSIDE = addDays(END, 1);
export const DAY = addDays(TODAY, 1);
export const OTHER_DAY = addDays(TODAY, 2);

/** Freeze `Date` at noon UTC of {@link TODAY} so a test cannot cross midnight. Timers keep running. */
export async function pinBrowserToday(page: Page) {
  await page.clock.setFixedTime(`${TODAY}T12:00:00.000Z`);
}
