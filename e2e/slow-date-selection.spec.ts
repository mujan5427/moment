import { expect, test, type Page } from "@playwright/test";
import { expandRangeToDates } from "../src/lib/dateMode.ts";
import { formatCreateDatesSummary } from "../src/lib/dateSummary.ts";
import { TODAY, pinBrowserToday, pinnedTodayDate } from "./dates";

function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  const y = date.getUTCFullYear().toString().padStart(4, "0");
  const m = (date.getUTCMonth() + 1).toString().padStart(2, "0");
  const d = date.getUTCDate().toString().padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const BASE_DATES = expandRangeToDates(TODAY, addDays(TODAY, 13));

type HoldWindow = Window & {
  __holdRenders: () => void;
  __releaseRenders: () => void;
  __pendingRenders: () => number;
};

/**
 * Defer React's commit microtask until the test releases it, and burn a
 * little CPU on release. WKWebView cannot be CPU-throttled from Playwright,
 * and a busy main thread lets several day taps land before the calendar
 * re-renders. `queueMicrotask` is wrapped before the app bundle loads so
 * React schedules through this hook.
 */
function installDeferredRender() {
  const orig = window.queueMicrotask.bind(window);
  let hold = false;
  const pending: Array<() => void> = [];
  window.queueMicrotask = (cb: () => void) => {
    if (!hold) {
      orig(cb);
      return;
    }
    pending.push(cb);
  };
  const holdWindow = window as unknown as HoldWindow;
  holdWindow.__holdRenders = () => {
    hold = true;
  };
  holdWindow.__releaseRenders = () => {
    const start = performance.now();
    while (performance.now() - start < 40) {
      // Mimic a slow WKWebView style/layout commit before selection paints.
    }
    hold = false;
    const batch = pending.splice(0);
    for (const fn of batch) fn();
  };
  holdWindow.__pendingRenders = () => pending.length;
}

async function openSpecificDates(page: Page) {
  await page.addInitScript(installDeferredRender);
  await pinBrowserToday(page);
  await page.goto("/en-us");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("radio", { name: "Specific dates" }).click();
  await expect(
    page.getByText("Tap the days people can vote on. Tap again to remove."),
  ).toBeVisible();
}

async function orangeDays(page: Page): Promise<string[]> {
  return page.locator('[role="gridcell"][data-selected="true"]').evaluateAll((nodes) =>
    nodes
      .filter((node) => node.getAttribute("data-outside") !== "true")
      .map((node) => node.getAttribute("data-day"))
      .filter((day): day is string => Boolean(day))
      .sort(),
  );
}

async function summaryCount(page: Page): Promise<number> {
  const line = page.locator("div[aria-live='polite'] p").first();
  const text = (await line.innerText()).trim();
  const match = /^(\d+) days selected$/.exec(text);
  if (!match) throw new Error(`summary count missing in ${JSON.stringify(text)}`);
  return Number(match[1]);
}

async function tapDays(page: Page, isos: readonly string[]) {
  for (const iso of isos) {
    const button = page.locator(`button[data-day="${iso}"]`).first();
    await button.scrollIntoViewIfNeeded();
    await button.tap();
  }
}

async function tapWhileRenderIsDeferred(page: Page, isos: readonly string[]) {
  await page.evaluate(() => (window as unknown as HoldWindow).__holdRenders());
  await tapDays(page, isos);
  const pending = await page.evaluate(() => (window as unknown as HoldWindow).__pendingRenders());
  expect(pending, "selection commits should stay deferred across the taps").toBeGreaterThan(0);
  await page.evaluate(() => (window as unknown as HoldWindow).__releaseRenders());
}

async function expectSelection(page: Page, dates: readonly string[]) {
  const expected = [...dates].sort();
  const orange = await orangeDays(page);
  const count = await summaryCount(page);
  const summary = formatCreateDatesSummary(expected, "en-us", pinnedTodayDate());
  if (summary.kind !== "many") {
    throw new Error(`expected many days, got ${summary.kind}`);
  }
  expect(orange, `orange cells ${orange.join(",")} vs summary ${count}`).toEqual(expected);
  expect(count).toBe(orange.length);
  await expect(page.locator("div[aria-live='polite']").getByText(summary.count, { exact: true })).toBeVisible();
}

test("dates mode: deferred render still deselects every tapped day", async ({ page }) => {
  await openSpecificDates(page);
  const remove = [1, 2, 3, 4].map((offset) => addDays(TODAY, offset));
  await tapWhileRenderIsDeferred(page, remove);
  await expectSelection(
    page,
    BASE_DATES.filter((iso) => !remove.includes(iso)),
  );
});

test("dates mode: deferred render still selects every tapped day", async ({ page }) => {
  await openSpecificDates(page);
  const add = [14, 15, 16, 17].map((offset) => addDays(TODAY, offset));
  await tapWhileRenderIsDeferred(page, add);
  await expectSelection(page, [...BASE_DATES, ...add]);
});
