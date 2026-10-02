import { expect, test, type Page } from "@playwright/test";
import { expandRangeToDates } from "../src/lib/dateMode.ts";
import {
  formatCandidateDateSpan,
  formatCreateDatesSummary,
  formatDateRangeSummary,
} from "../src/lib/dateSummary.ts";
import { DAY, OTHER_DAY, TODAY, pinBrowserToday, pinnedTodayDate } from "./dates";
import { pickCreateDates } from "./pick-create-dates";
import { clickCreateDay } from "./pick-create-range";
import { revealDay } from "./reveal-day";

function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  const y = date.getUTCFullYear().toString().padStart(4, "0");
  const m = (date.getUTCMonth() + 1).toString().padStart(2, "0");
  const d = date.getUTCDate().toString().padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const FIRST = addDays(TODAY, 1);
const GAP = addDays(TODAY, 2);
const SECOND = addDays(TODAY, 3);
const OPEN = addDays(TODAY, 5);
const OUTSIDE = addDays(TODAY, 6);
const CANDIDATES = [FIRST, SECOND, OPEN] as const;

async function submitDays(page: Page, name: string, days: readonly string[]) {
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByLabel("Your display name").fill(name);
  for (const day of days) {
    const button = await revealDay(page, day);
    await button.click();
  }
  await page.getByRole("button", { name: "Submit availability" }).click();
  await expect(page.getByText("Your submission")).toBeVisible();
}

test("labels the date type toggle in zh-TW and converts between modes", async ({
  page,
}) => {
  await pinBrowserToday(page);
  await page.goto("/zh-tw");

  const range = page.getByRole("radio", { name: "連續區間" });
  const dates = page.getByRole("radio", { name: "指定日期" });
  await expect(range).toBeChecked();
  await expect(dates).not.toBeChecked();

  await expect(range).toHaveClass(/bg-white/);
  await expect(range).toHaveClass(/text-primary/);
  await expect(range).toHaveClass(/ring-primary/);
  await expect(range).not.toHaveClass(/bg-primary/);

  await range.focus();
  await page.keyboard.press("ArrowRight");
  await expect(dates).toBeChecked();
  await expect(dates).toHaveClass(/bg-white/);
  await expect(dates).not.toHaveClass(/bg-primary/);
  const selected = expandRangeToDates(TODAY, addDays(TODAY, 13));
  const summary = formatCreateDatesSummary(selected, "zh-tw", pinnedTodayDate());
  assertMany(summary);
  const live = page.locator("[aria-live='polite']").filter({ hasText: summary.count });
  await expect(live).toHaveCount(1);
  await expect(live.getByText(summary.count, { exact: true })).toBeVisible();
  await expect(live.getByText(summary.span, { exact: true })).toBeVisible();
  await expect(live.getByText(summary.note, { exact: true })).toBeVisible();
  await expect(live.locator("p").nth(0)).toHaveClass(/font-semibold/);
  await expect(live.locator("p").nth(1)).toHaveClass(/text-ink-75/);
  await expect(live.locator("p").nth(2)).toHaveClass(/text-ink-60/);
  await expect(live).not.toHaveClass(/text-primary/);
  await expect(page.getByRole("button", { name: /^移除 / })).toHaveCount(0);
  await expect(page.getByText("共 14 天", { exact: true })).toHaveCount(0);
  await expect(
    page.getByText("點選要開放投票的日子，再點一次可取消。"),
  ).toBeVisible();
  await expect(
    page.getByText("已把區間內每天都選起來，再點一次日期可以取消。"),
  ).toHaveCount(0);

  await page.keyboard.press("ArrowLeft");
  await expect(range).toBeChecked();
  await expect(
    page.getByText("已把區間內每天都選起來，再點一次日期可以取消。"),
  ).toHaveCount(0);
  await expect(page.getByText(summary.note)).toHaveCount(0);
  await expect(page.locator("[aria-live='polite']").filter({ hasText: summary.count })).toHaveCount(0);
  await expect(page.getByText("已改為從最早到最晚的連續區間。")).toBeVisible();
  await expect(page.locator("form")).toContainText(
    formatDateRangeSummary({ start: TODAY, end: addDays(TODAY, 13) }, "zh-tw"),
  );
});

function assertMany(
  summary: ReturnType<typeof formatCreateDatesSummary>,
): asserts summary is Extract<ReturnType<typeof formatCreateDatesSummary>, { kind: "many" }> {
  if (summary.kind !== "many") {
    throw new Error(`expected many days, got ${summary.kind}`);
  }
}

test("requires at least one specific date", async ({ page }) => {
  await pinBrowserToday(page);
  await page.goto("/en-us");
  await page.getByLabel("What are we planning?").fill("Empty dates");
  await pickCreateDates(page, [DAY, OTHER_DAY]);
  for (const iso of [DAY, OTHER_DAY]) {
    await clickCreateDay(page, iso);
  }
  const empty = formatCreateDatesSummary([], "en-us", pinnedTodayDate());
  if (empty.kind !== "empty") throw new Error("expected an empty summary");
  await expect(
    page.locator("[aria-live='polite']").filter({ hasText: empty.text }).getByText(empty.text, { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Create moment & copy link" }).click();
  await expect(page.getByText("Pick at least one day.", { exact: true })).toBeVisible();
  await expect(page.getByText("Moment created")).toHaveCount(0);
});

test("creates specific dates, votes, and greys non-candidate days", async ({
  page,
  browser,
  baseURL,
}) => {
  const title = `E2E dates ${Date.now().toString(36)}`;

  await pinBrowserToday(page);
  await page.goto("/en-us");
  await page.getByLabel("What are we planning?").fill(title);
  await pickCreateDates(page, CANDIDATES);
  await page.getByRole("button", { name: "Create moment & copy link" }).click();

  await expect(page.getByText("Moment created")).toBeVisible();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();

  const inviteUrl = await page.getByLabel("Share this link").inputValue();
  expect(inviteUrl.toLowerCase()).not.toMatch(/vercel\.app|supabase\.co|nbdjmbupsqvmyreetixx/);
  const invite = new URL(inviteUrl);
  expect(["localhost", "127.0.0.1", "::1"]).toContain(invite.hostname);
  expect(invite.origin).toBe(new URL(baseURL!).origin);

  await page.getByRole("link", { name: "Open the moment" }).click();
  await expect(page).toHaveURL(/\/en-us\/m\//);
  const span = formatCandidateDateSpan(
    CANDIDATES,
    "en-us",
    new Date(Number(TODAY.slice(0, 4)), 0, 1),
  );
  await expect(
    page.getByText(`${CANDIDATES.length} candidate days · ${span}`, { exact: true }),
  ).toBeVisible();

  const gap = await revealDay(page, GAP);
  await expect(gap).toBeDisabled();
  await expect(gap).toHaveAttribute("data-candidate", "false");
  await expect(gap).toHaveClass(/day-non-candidate/);
  await expect(gap).toHaveClass(/line-through/);
  await expect(gap).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");

  const candidate = await revealDay(page, FIRST);
  await expect(candidate).toBeEnabled();
  await expect(candidate).toHaveAttribute("data-candidate", "true");

  const outside = await revealDay(page, OUTSIDE);
  await expect(outside).toBeDisabled();
  await expect(outside).not.toHaveAttribute("data-candidate", "false");

  await submitDays(page, "Ada", [FIRST, SECOND]);
  await expect(page.getByText("Ada — 2 days")).toBeVisible();

  const guest = await browser.newContext({
    locale: "en-US",
    timezoneId: "UTC",
    baseURL,
  });
  try {
    const bo = await guest.newPage();
    await pinBrowserToday(bo);
    await bo.goto(inviteUrl);
    await expect(bo).toHaveURL(/\/en-us\/m\//);
    await submitDays(bo, "Bo", [FIRST]);
    await expect(bo.getByText("Bo — 1 day")).toBeVisible();

    const heatGap = await revealDay(bo, GAP);
    await expect(heatGap).toBeDisabled();
    await expect(heatGap).toHaveAttribute("data-candidate", "false");
    await expect(heatGap).toHaveClass(/day-non-candidate/);
    await expect(heatGap).not.toHaveClass(/line-through/);
    await expect(heatGap).not.toHaveClass(/bg-subtle/);
    await expect(heatGap).not.toHaveClass(/bg-heat/);
    await expect(heatGap).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(heatGap).toHaveCSS("color", "rgb(140, 140, 140)");

    const heatEmpty = await revealDay(bo, OPEN);
    await expect(heatEmpty).toBeDisabled();
    await expect(heatEmpty).toHaveAttribute("data-candidate", "true");
    await expect(heatEmpty).toHaveClass(/bg-subtle/);
    await expect(heatEmpty).not.toHaveClass(/day-non-candidate/);

    await expect(await revealDay(bo, FIRST)).toBeEnabled();
    await expect(bo.getByText("Not a candidate")).toBeVisible();

    await page.reload();
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    const reloadedGap = await revealDay(page, GAP);
    await expect(reloadedGap).toBeDisabled();
    await expect(reloadedGap).toHaveClass(/day-non-candidate/);
  } finally {
    await guest.close();
  }
});
