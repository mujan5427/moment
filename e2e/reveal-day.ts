import type { Locator, Page } from "@playwright/test";

/** Bring a calendar day into the visible month grid and return its button. */
export async function revealDay(page: Page, iso: string): Promise<Locator> {
  const button = page.getByRole("button", { name: new RegExp(`^${iso}(?:,|$)`) });
  for (let attempt = 0; attempt < 18; attempt++) {
    if ((await button.count()) > 0) return button.first();
    const names = await page.getByRole("button").evaluateAll((nodes) =>
      nodes
        .map((node) => node.getAttribute("aria-label") ?? "")
        .map((label) => /^(\d{4}-\d{2}-\d{2})/.exec(label)?.[1] ?? "")
        .filter((day) => day.length > 0)
        .sort(),
    );
    const anchor = names[Math.floor(names.length / 2)];
    if (!anchor) throw new Error("Calendar has no days");
    const name = iso < anchor ? "Previous month" : "Next month";
    await page.getByRole("button", { name }).click();
  }
  throw new Error(`Could not reveal ${iso}`);
}
