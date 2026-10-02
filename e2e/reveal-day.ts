import type { Locator, Page } from "@playwright/test";

/** Bring a calendar day into the visible month grid and return its button. */
export async function revealDay(page: Page, iso: string): Promise<Locator> {
  const button = page.locator(
    `button[aria-label="${iso}"], button[aria-label^="${iso},"]`,
  );
  for (let attempt = 0; attempt < 18; attempt++) {
    if ((await button.count()) > 0) return button.first();
    const names = await page.locator("button[aria-label]").evaluateAll((nodes) =>
      nodes
        .map((node) => node.getAttribute("aria-label") ?? "")
        .map((label) => /^(\d{4}-\d{2}-\d{2})/.exec(label)?.[1] ?? "")
        .filter((day) => day.length > 0)
        .sort(),
    );
    if (names.includes(iso)) return button.first();
    const anchor = names[Math.floor(names.length / 2)];
    if (!anchor) throw new Error("Calendar has no days");
    const label = iso < anchor ? "Previous month" : "Next month";
    const nav = page.getByRole("button", { name: label, exact: true });
    if (await nav.isDisabled()) {
      throw new Error(`Could not reveal ${iso}; ${label} is disabled`);
    }
    await nav.click();
  }
  throw new Error(`Could not reveal ${iso}`);
}
