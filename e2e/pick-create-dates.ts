import { expect, type Page } from "@playwright/test";
import { expandRangeToDates } from "../src/lib/dateMode.ts";
import { formatDayCount, formatMonthDay } from "../src/lib/dateSummary.ts";
import { pickCreateRange } from "./pick-create-range";

/**
 * Select an exact set of create-page candidate days.
 * Picks the bounding range, switches to specific dates, then removes gaps.
 */
export async function pickCreateDates(page: Page, dates: readonly string[]) {
  const sorted = [...dates].sort();
  const start = sorted[0];
  const end = sorted[sorted.length - 1];
  if (!start || !end) throw new Error("pick at least one date");

  await pickCreateRange(page, start, end);
  await page.getByRole("radio", { name: "Specific dates" }).click();
  await expect(
    page.getByText("Selected every day in the range. Tap × to remove any."),
  ).toBeVisible();

  const keep = new Set(sorted);
  for (const iso of expandRangeToDates(start, end)) {
    if (keep.has(iso)) continue;
    await page
      .getByRole("button", { name: `Remove ${formatMonthDay(iso, "en-us")}`, exact: true })
      .click();
  }

  await expect(page.getByText(formatDayCount(sorted.length, "en-us"), { exact: true })).toBeVisible();
}
