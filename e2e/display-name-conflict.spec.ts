import { expect, test } from "@playwright/test";
import { DAY, END, OTHER_DAY, START, pinBrowserToday } from "./dates";
import { pickCreateRange } from "./pick-create-range";

test("rejects a duplicate display name and accepts a different one", async ({
  page,
  browser,
  baseURL,
}) => {
  const title = `E2E names ${Date.now().toString(36)}`;

  await pinBrowserToday(page);
  await page.goto("/en-us");
  await page.getByLabel("What are we planning?").fill(title);
  await pickCreateRange(page, START, END);
  await page.getByRole("button", { name: "Create moment & copy link" }).click();
  await expect(page.getByText("Moment created")).toBeVisible();

  const inviteUrl = await page.getByLabel("Share this link").inputValue();
  expect(new URL(inviteUrl).hostname).toMatch(/^(localhost|127\.0\.0\.1|::1)$/);

  await page.getByRole("link", { name: "Open the moment" }).click();
  await page.getByLabel("Your display name").fill("Ada");
  await page.getByRole("button", { name: DAY, exact: true }).click();
  await page.getByRole("button", { name: "Submit availability" }).click();
  await expect(page.getByText("Ada — 1 day")).toBeVisible();

  const guest = await browser.newContext({
    locale: "en-US",
    timezoneId: "UTC",
    baseURL,
  });
  try {
    const other = await guest.newPage();
    await pinBrowserToday(other);
    await other.goto(inviteUrl);
    await expect(other).toHaveURL(/\/en-us\/m\//);
    await other.getByLabel("Your display name").fill("Ada");
    await other.getByRole("button", { name: OTHER_DAY, exact: true }).click();
    await other.getByRole("button", { name: "Submit availability" }).click();

    await expect(
      other.getByText(
        "That name is already used in this moment. Pick a different display name.",
      ),
    ).toBeVisible();
    await expect(other.getByLabel("Your display name")).toBeVisible();
    await expect(other.getByText("Your submission")).toHaveCount(0);

    await other.getByLabel("Your display name").fill("Bo");
    await other.getByRole("button", { name: "Submit availability" }).click();
    await expect(other.getByText("Bo — 1 day")).toBeVisible();
    await expect(
      other.getByRole("button", { name: `${OTHER_DAY}, 1 of 2 available` }),
    ).toBeEnabled();
    await expect(
      other.getByRole("button", { name: `${DAY}, 1 of 2 available` }),
    ).toBeEnabled();
  } finally {
    await guest.close();
  }
});
