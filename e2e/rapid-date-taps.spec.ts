import { devices, expect, test, type Locator, type Page } from "@playwright/test";
import { expandRangeToDates } from "../src/lib/dateMode.ts";
import {
  formatCreateDatesSummary,
  formatDateRangeSummary,
} from "../src/lib/dateSummary.ts";
import { TODAY, pinBrowserToday, pinnedTodayDate } from "./dates";

const iphone = devices["iPhone 12"];

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: iphone.deviceScaleFactor,
  userAgent: iphone.userAgent,
});

function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  const y = date.getUTCFullYear().toString().padStart(4, "0");
  const m = (date.getUTCMonth() + 1).toString().padStart(2, "0");
  const d = date.getUTCDate().toString().padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Default create range is today through today+13, so this day starts unselected. */
const EXTRA = addDays(TODAY, 14);
const BASE_DATES = expandRangeToDates(TODAY, addDays(TODAY, 13));

async function openCreate(page: Page, mode: "range" | "dates") {
  await pinBrowserToday(page);
  await page.goto("/en-us");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  if (mode === "dates") {
    await page.getByRole("radio", { name: "Specific dates" }).click();
    await expect(
      page.getByText("Tap the days people can vote on. Tap again to remove."),
    ).toBeVisible();
  }
}

async function revealDayButton(page: Page, iso: string): Promise<Locator> {
  const button = page.locator(`button[data-day="${iso}"]`);
  for (let attempt = 0; attempt < 24; attempt++) {
    if ((await button.count()) > 0) {
      await button.first().scrollIntoViewIfNeeded();
      await expect(button.first()).toBeVisible();
      return button.first();
    }
    const days = await page.locator("button[data-day]").evaluateAll((nodes) =>
      nodes
        .map((node) => node.getAttribute("data-day"))
        .filter((day): day is string => Boolean(day))
        .sort(),
    );
    const anchor = days[Math.floor(days.length / 2)];
    if (!anchor) throw new Error("Calendar has no days");
    const name = iso < anchor ? "Previous month" : "Next month";
    await page.getByRole("button", { name, exact: true }).click();
  }
  throw new Error(`Could not reveal ${iso}`);
}

/** Real touch taps, back to back, with no extra delay between them. */
async function rapidTap(button: Locator, times: number) {
  for (let i = 0; i < times; i++) {
    await button.tap();
  }
}

async function rapidTapDays(page: Page, isos: readonly string[]) {
  const buttons: Locator[] = [];
  for (const iso of isos) buttons.push(await revealDayButton(page, iso));
  for (const button of buttons) await button.tap();
}

function dayCell(page: Page, iso: string) {
  return page.locator(`[role="gridcell"][data-day="${iso}"]`);
}

async function expectSelected(page: Page, iso: string, selected: boolean) {
  const cell = dayCell(page, iso);
  if (selected) {
    await expect(cell).toHaveAttribute("data-selected", "true");
  } else {
    await expect(cell).not.toHaveAttribute("data-selected");
  }
}

async function expectDatesSummary(page: Page, dates: readonly string[]) {
  const summary = formatCreateDatesSummary(dates, "en-us", pinnedTodayDate());
  if (summary.kind !== "many") {
    throw new Error(`expected many days, got ${summary.kind}`);
  }
  const live = page.locator("[aria-live='polite']").filter({ hasText: summary.count });
  await expect(live.getByText(summary.count, { exact: true })).toBeVisible();
}

async function expectTouchManipulation(page: Page, iso: string) {
  await expect(dayCell(page, iso)).toHaveCSS("touch-action", "manipulation");
  await expect(page.locator(`button[data-day="${iso}"]`)).toHaveCSS(
    "touch-action",
    "manipulation",
  );
}

test("day cells use touch-action manipulation in range and dates modes", async ({
  page,
}) => {
  await openCreate(page, "range");
  await expectTouchManipulation(page, TODAY);

  await page.getByRole("radio", { name: "Specific dates" }).click();
  await expect(
    page.getByText("Tap the days people can vote on. Tap again to remove."),
  ).toBeVisible();
  await expectTouchManipulation(page, TODAY);
});

for (const n of [2, 3, 4, 5]) {
  test(`dates mode: ${n} rapid taps on one day ${n === 2 ? "(double-tap) " : ""}follow parity`, async ({
    page,
  }) => {
    await openCreate(page, "dates");
    const button = await revealDayButton(page, EXTRA);
    await rapidTap(button, n);

    const selected = n % 2 === 1;
    await expectSelected(page, EXTRA, selected);
    await expectDatesSummary(page, selected ? [...BASE_DATES, EXTRA] : BASE_DATES);
  });
}

test("dates mode: rapid taps on different days all register", async ({ page }) => {
  await openCreate(page, "dates");
  const days = [14, 15, 16, 17].map((offset) => addDays(TODAY, offset));
  await rapidTapDays(page, days);

  for (const iso of days) await expectSelected(page, iso, true);
  await expectDatesSummary(page, [...BASE_DATES, ...days]);
});

test("range mode: two rapid taps set the inclusive range", async ({ page }) => {
  await openCreate(page, "range");
  const start = addDays(TODAY, 14);
  const end = addDays(TODAY, 15);
  await rapidTapDays(page, [start, end]);

  await expectSelected(page, start, true);
  await expectSelected(page, end, true);
  await expect(
    page.getByText(formatDateRangeSummary({ start, end }, "en-us"), { exact: true }),
  ).toBeVisible();
});

test("range mode: two rapid taps on the same day make a one-day range", async ({
  page,
}) => {
  await openCreate(page, "range");
  const iso = addDays(TODAY, 14);
  const button = await revealDayButton(page, iso);
  await rapidTap(button, 2);

  await expectSelected(page, iso, true);
  await expect(
    page.getByText(formatDateRangeSummary({ start: iso, end: iso }, "en-us"), {
      exact: true,
    }),
  ).toBeVisible();
});

test("range mode: a third rapid tap starts a new range", async ({ page }) => {
  await openCreate(page, "range");
  const days = [14, 16, 18].map((offset) => addDays(TODAY, offset));
  await rapidTapDays(page, days);

  await expectSelected(page, days[0], false);
  await expectSelected(page, days[1], false);
  await expectSelected(page, days[2], true);
  await expect(
    page.getByText(formatDateRangeSummary({ start: days[2] }, "en-us"), { exact: true }),
  ).toBeVisible();
});
