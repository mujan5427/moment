import { expect, test, type Locator, type Page } from "@playwright/test";

async function openCreate(page: Page, search = "") {
  await page.goto(`/zh-tw${search}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("radio", { name: "指定日期" }).click();
  await expect(page.locator("button[data-day]").first()).toBeVisible();
}

async function dayAbovePanel(page: Page): Promise<Locator> {
  const buttons = page.locator("button[data-day]:not([disabled])");
  const viewport = page.viewportSize();
  const limit = viewport ? viewport.height * 0.5 : 400;
  const count = await buttons.count();
  for (let i = 0; i < count; i += 1) {
    const box = await buttons.nth(i).boundingBox();
    if (box && box.y > 0 && box.y + box.height < limit) return buttons.nth(i);
  }
  return buttons.first();
}

test("create page has no tap diagnostics without the flag", async ({ page }) => {
  await openCreate(page);
  await expect(page.getByTestId("tap-debug")).toHaveCount(0);
  await expect(page.getByText("Copy / 複製紀錄")).toHaveCount(0);
  await expect(page.getByText("Clear / 清除")).toHaveCount(0);
});

test("tapdebug=1 renders the panel and logs a day tap", async ({ page }) => {
  await openCreate(page, "?tapdebug=1");
  const panel = page.getByTestId("tap-debug");
  await expect(panel).toBeVisible();
  await expect(panel).toContainText("state=");
  await expect(page.getByRole("button", { name: "Copy / 複製紀錄" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Clear / 清除" })).toBeVisible();
  const log = page.getByTestId("tap-debug-log");
  await expect(log).toContainText("commit n=");

  const day = await dayAbovePanel(page);
  const iso = await day.getAttribute("data-day");
  expect(iso).toBeTruthy();
  await day.click();

  await expect(log).toContainText(`toggle day=${iso}`);
  await expect(log).toContainText(`click day=${iso}`);
  await expect(log).toContainText("commit n=");
  await expect(log).toContainText("summary n=");
});
