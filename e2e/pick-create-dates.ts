import { expect, type Page } from "@playwright/test";
import { expandRangeToDates } from "../src/lib/dateMode.ts";
import { formatCreateDatesSummary } from "../src/lib/dateSummary.ts";
import { pinnedTodayDate } from "./dates";
import { clickCreateDay, pickCreateRange } from "./pick-create-range";

/**
 * Select an exact set of create-page candidate days.
 * Picks the bounding range, switches to specific dates, then taps gap days again.
 */
export async function pickCreateDates(page: Page, dates: readonly string[]) {
  const sorted = [...dates].sort();
  const start = sorted[0];
  const end = sorted[sorted.length - 1];
  if (!start || !end) throw new Error("pick at least one date");

  await pickCreateRange(page, start, end);
  await page.getByRole("radio", { name: "Specific dates" }).click();
  await expect(
    page.getByText("Selected every day in the range. Tap a day again to remove it."),
  ).toHaveCount(0);

  const expanded = expandRangeToDates(start, end);
  const expandedSummary = formatCreateDatesSummary(expanded, "en-us", pinnedTodayDate());
  const expandedLive = page.locator("[aria-live='polite']").filter({
    hasText: expandedSummary.kind === "many" ? expandedSummary.count : expandedSummary.text,
  });
  await expect(expandedLive).toHaveCount(1);
  if (expandedSummary.kind === "many") {
    await expect(expandedLive.getByText(expandedSummary.count, { exact: true })).toBeVisible();
    await expect(expandedLive.getByText(expandedSummary.span, { exact: true })).toBeVisible();
    await expect(expandedLive.getByText(expandedSummary.note, { exact: true })).toBeVisible();
  } else {
    await expect(expandedLive.getByText(expandedSummary.text, { exact: true })).toBeVisible();
  }

  const keep = new Set(sorted);
  for (const iso of expandRangeToDates(start, end)) {
    if (keep.has(iso)) continue;
    await clickCreateDay(page, iso);
  }

  const summary = formatCreateDatesSummary(sorted, "en-us", pinnedTodayDate());
  const live = page.locator("[aria-live='polite']").filter({
    hasText: summary.kind === "many" ? summary.count : summary.text,
  });
  await expect(live).toHaveCount(1);
  if (summary.kind === "many") {
    await expect(live.getByText(summary.count, { exact: true })).toBeVisible();
    await expect(live.getByText(summary.span, { exact: true })).toBeVisible();
    await expect(live.getByText(summary.note, { exact: true })).toBeVisible();
  } else {
    await expect(live.getByText(summary.text, { exact: true })).toBeVisible();
  }
  await expect(page.getByRole("button", { name: /^Remove / })).toHaveCount(0);
}
