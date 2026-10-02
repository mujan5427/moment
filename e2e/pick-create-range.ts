import { expect, type Page } from "@playwright/test";
import { formatDateRangeSummary } from "../src/lib/dateSummary.ts";

/**
 * Select a create-page range by tapping calendar days.
 * Navigates months until each day is on screen.
 */
export async function clickCreateDay(page: Page, iso: string) {
  await clickDay(page, iso);
}

export async function pickCreateRange(page: Page, start: string, end: string) {
  await clickCreateDay(page, start);
  await clickCreateDay(page, end);
  await expect(page.locator("form")).toContainText(
    formatDateRangeSummary({ start, end }, "en-us"),
  );
}

async function clickDay(page: Page, iso: string) {
  const button = page.locator(`button[data-day="${iso}"]`);
  for (let attempt = 0; attempt < 36; attempt++) {
    if ((await button.count()) > 0 && (await button.first().isVisible())) {
      await button.first().click();
      return;
    }
    const days = await page.locator("[data-day]").evaluateAll((nodes) =>
      nodes
        .map((node) => node.getAttribute("data-day"))
        .filter((day): day is string => Boolean(day))
        .sort(),
    );
    const anchor = days[Math.floor(days.length / 2)];
    if (!anchor) {
      throw new Error("Calendar has no days");
    }
    const name = iso < anchor ? "Previous month" : "Next month";
    await page.getByRole("button", { name }).click();
  }
  throw new Error(`Could not select ${iso}`);
}
