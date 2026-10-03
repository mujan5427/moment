import { expect, test, type Page } from "@playwright/test";
import { addMonths, format } from "date-fns";
import { enUS } from "date-fns/locale";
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

/** Last day of the default 14-day selection, so it starts on. */
const LAST = addDays(TODAY, 13);
/** The next day is outside that selection, so it starts off. */
const DAY = addDays(TODAY, 14);
const NEXT = addDays(TODAY, 15);
const BASE_DATES = expandRangeToDates(TODAY, LAST);

type PointerStep = {
  kind: "pointer";
  type: "pointerdown" | "pointerup" | "pointercancel";
  pointerId: number;
  pointerType: "touch" | "pen";
};

type ClickStep = {
  kind: "click";
  type: "click" | "dblclick";
  detail: number;
};

type Step = PointerStep | ClickStep;

function pointer(
  type: PointerStep["type"],
  pointerId: number,
  pointerType: PointerStep["pointerType"] = "touch",
): PointerStep {
  return { kind: "pointer", type, pointerId, pointerType };
}

function click(detail: number, type: ClickStep["type"] = "click"): ClickStep {
  return { kind: "click", type, detail };
}

async function openSpecificDates(page: Page, search = "") {
  await pinBrowserToday(page);
  await page.goto(`/en-us${search}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("radio", { name: "Specific dates" }).click();
  await expect(
    page.getByText("Tap the days people can vote on. Tap again to remove."),
  ).toBeVisible();
}

async function revealDay(page: Page, iso: string) {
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

/**
 * `bubbles: true` so the click still reaches react-day-picker when the touch
 * path is absent. That is what makes the compat-click cases fail on master.
 */
async function dispatchOnDay(page: Page, iso: string, steps: readonly Step[]) {
  const button = page.locator(`button[data-day="${iso}"]`).first();
  await button.evaluate((el, planned) => {
    const rect = el.getBoundingClientRect();
    const clientX = rect.x + rect.width / 2;
    const clientY = rect.y + rect.height / 2;
    for (const step of planned) {
      if (step.kind === "pointer") {
        el.dispatchEvent(
          new PointerEvent(step.type, {
            bubbles: true,
            cancelable: true,
            composed: true,
            pointerId: step.pointerId,
            pointerType: step.pointerType,
            isPrimary: true,
            clientX,
            clientY,
            button: 0,
            buttons: step.type === "pointerdown" ? 1 : 0,
            view: window,
          }),
        );
        continue;
      }
      el.dispatchEvent(
        new MouseEvent(step.type, {
          bubbles: true,
          cancelable: true,
          composed: true,
          detail: step.detail,
          clientX,
          clientY,
          button: 0,
          view: window,
        }),
      );
    }
  }, steps);
}

/** Month caption, e.g. "October 2026". Matches react-day-picker's en-US caption. */
function monthCaption(date: Date): string {
  return format(date, "LLLL y", { locale: enUS });
}

/**
 * Touch a day (pointerdown, pointerup, click detail=1), then in the same turn
 * click a calendar control with detail=1. Returns the elapsed `performance.now()`
 * gap, which stays under 300ms and inside the 700ms suppress window.
 */
async function touchDayThenClick(
  page: Page,
  iso: string,
  controlName: "Next month" | "Previous month",
): Promise<number> {
  return page.evaluate(
    ({ dayIso, name }) => {
      const day = document.querySelector(`button[data-day="${dayIso}"]`);
      if (!(day instanceof HTMLButtonElement)) {
        throw new Error(`missing day ${dayIso}`);
      }
      const control = [...document.querySelectorAll("button")].find(
        (button) => button.getAttribute("aria-label") === name,
      );
      if (!(control instanceof HTMLButtonElement)) {
        throw new Error(`missing ${name}`);
      }
      const point = (el: HTMLElement) => {
        const rect = el.getBoundingClientRect();
        return {
          clientX: rect.x + rect.width / 2,
          clientY: rect.y + rect.height / 2,
        };
      };
      const firePointer = (el: HTMLElement, type: "pointerdown" | "pointerup") => {
        const { clientX, clientY } = point(el);
        el.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            composed: true,
            pointerId: 1,
            pointerType: "touch",
            isPrimary: true,
            clientX,
            clientY,
            button: 0,
            buttons: type === "pointerdown" ? 1 : 0,
            view: window,
          }),
        );
      };
      const fireClick = (el: HTMLElement) => {
        const { clientX, clientY } = point(el);
        el.dispatchEvent(
          new MouseEvent("click", {
            bubbles: true,
            cancelable: true,
            composed: true,
            detail: 1,
            clientX,
            clientY,
            button: 0,
            view: window,
          }),
        );
      };
      const started = performance.now();
      firePointer(day, "pointerdown");
      firePointer(day, "pointerup");
      fireClick(day);
      fireClick(control);
      return performance.now() - started;
    },
    { dayIso: iso, name: controlName },
  );
}

function countLine(text: string, needle: string): number {
  let count = 0;
  let from = 0;
  while (from < text.length) {
    const at = text.indexOf(needle, from);
    if (at < 0) return count;
    count += 1;
    from = at + needle.length;
  }
  return count;
}

async function logText(page: Page): Promise<string> {
  return page.getByTestId("tap-debug-log").innerText();
}

async function expectToggleCount(page: Page, iso: string, toggles: number) {
  await expect.poll(async () => countLine(await logText(page), `toggle day=${iso} before=`)).toBe(toggles);
  await expect.poll(async () => countLine(await logText(page), `touch-toggle day=${iso}`)).toBe(toggles);
}

async function expectSelected(page: Page, iso: string, selected: boolean) {
  const cell = page.locator(`[role="gridcell"][data-day="${iso}"]`).first();
  if (selected) await expect(cell).toHaveAttribute("data-selected", "true");
  else await expect(cell).not.toHaveAttribute("data-selected");
}

async function expectFocused(page: Page, iso: string) {
  await expect(page.locator(`[role="gridcell"][data-day="${iso}"]`).first()).toHaveAttribute(
    "data-focused",
    "true",
  );
}

async function expectDatesSummary(page: Page, dates: readonly string[]) {
  const summary = formatCreateDatesSummary(dates, "en-us", pinnedTodayDate());
  const live = page.locator("[aria-live='polite']");
  if (summary.kind === "many") {
    await expect(live.getByText(summary.count, { exact: true })).toBeVisible();
    return;
  }
  await expect(live.getByText(summary.text, { exact: true })).toBeVisible();
}

async function flushPaints(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve());
        });
      }),
  );
}

test.describe("touch and pen day targeting", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(
      !testInfo.project.name.includes("mobile"),
      "touch routing is covered on the mobile projects",
    );
  });

  test.beforeEach(async ({ page }) => {
    await openSpecificDates(page, "?tapdebug=1");
    await expect(page.getByTestId("tap-debug")).toBeVisible();
    await expect(page.getByTestId("tap-debug-log")).toContainText("commit n=");
    await revealDay(page, DAY);
    await revealDay(page, NEXT);
  });

  test("same cell: pointer sequence plus detail=2 click toggles once", async ({ page }) => {
    await dispatchOnDay(page, DAY, [
      pointer("pointerdown", 1),
      pointer("pointerup", 1),
      click(1),
      click(2),
      click(2, "dblclick"),
    ]);

    await expectToggleCount(page, DAY, 1);
    await expectSelected(page, DAY, true);
    await expectFocused(page, DAY);
    const text = await logText(page);
    expect(countLine(text, `click suppressed day=${DAY} detail=1`)).toBe(1);
    expect(countLine(text, `click suppressed day=${DAY} detail=2`)).toBeGreaterThanOrEqual(1);
    await expectDatesSummary(page, [...BASE_DATES, DAY]);
  });

  test("same cell: two pointer sequences toggle twice", async ({ page }) => {
    await dispatchOnDay(page, DAY, [
      pointer("pointerdown", 1),
      pointer("pointerup", 1),
      pointer("pointerdown", 2),
      pointer("pointerup", 2),
    ]);

    await expectToggleCount(page, DAY, 2);
    await expectSelected(page, DAY, false);
    await expectDatesSummary(page, BASE_DATES);
  });

  test("same cell: two touches under 350ms toggle twice", async ({ page }) => {
    await dispatchOnDay(page, DAY, [
      pointer("pointerdown", 1),
      pointer("pointerup", 1),
      click(1),
    ]);
    await page.clock.fastForward(200);
    await dispatchOnDay(page, DAY, [
      pointer("pointerdown", 2),
      pointer("pointerup", 2),
      click(1),
    ]);

    await expectToggleCount(page, DAY, 2);
    await expectSelected(page, DAY, false);
    await expectDatesSummary(page, BASE_DATES);
  });

  test("adjacent cell: later detail=2 click does not retoggle the first day", async ({ page }) => {
    await dispatchOnDay(page, DAY, [
      pointer("pointerdown", 1),
      pointer("pointerup", 1),
      click(1),
    ]);
    await dispatchOnDay(page, NEXT, [pointer("pointerdown", 2), pointer("pointerup", 2)]);
    await dispatchOnDay(page, DAY, [click(2), click(2, "dblclick")]);

    await expectToggleCount(page, DAY, 1);
    await expectToggleCount(page, NEXT, 1);
    await expectSelected(page, DAY, true);
    await expectSelected(page, NEXT, true);
    await expectFocused(page, NEXT);
    await expect(page.locator(`[role="gridcell"][data-day="${DAY}"]`).first()).not.toHaveAttribute(
      "data-focused",
      "true",
    );
    const text = await logText(page);
    expect(text).toContain(`click suppressed day=${DAY} detail=2`);
    await expectDatesSummary(page, [...BASE_DATES, DAY, NEXT]);
  });

  test("adjacent cell: deselected day stays off and the next day turns on", async ({ page }) => {
    await revealDay(page, LAST);
    await revealDay(page, DAY);
    await expectSelected(page, LAST, true);
    await expectSelected(page, DAY, false);

    await dispatchOnDay(page, LAST, [
      pointer("pointerdown", 1),
      pointer("pointerup", 1),
      click(1),
    ]);
    await dispatchOnDay(page, DAY, [pointer("pointerdown", 2), pointer("pointerup", 2)]);
    await dispatchOnDay(page, LAST, [click(2), click(2, "dblclick")]);

    await expectToggleCount(page, LAST, 1);
    await expectToggleCount(page, DAY, 1);
    await expectSelected(page, LAST, false);
    await expectSelected(page, DAY, true);
    await expectDatesSummary(
      page,
      [...BASE_DATES.filter((iso) => iso !== LAST), DAY],
    );
  });

  test("adjacent cell: detail=2 click between pointerdown and pointerup does not retoggle the first day", async ({
    page,
  }) => {
    await dispatchOnDay(page, DAY, [
      pointer("pointerdown", 1),
      pointer("pointerup", 1),
      click(1),
    ]);
    // Let the first touch's suppress window expire so this click is covered
    // only by the second touch's pointerdown.
    await page.clock.fastForward(800);
    await dispatchOnDay(page, NEXT, [pointer("pointerdown", 2)]);
    await dispatchOnDay(page, DAY, [click(2), click(2, "dblclick")]);
    await dispatchOnDay(page, NEXT, [pointer("pointerup", 2)]);

    await expectToggleCount(page, DAY, 1);
    await expectToggleCount(page, NEXT, 1);
    await expectSelected(page, DAY, true);
    await expectSelected(page, NEXT, true);
    await expectFocused(page, NEXT);
  });

  test("pen: pointer sequence plus detail=2 click toggles once", async ({ page }) => {
    await dispatchOnDay(page, DAY, [
      pointer("pointerdown", 7, "pen"),
      pointer("pointerup", 7, "pen"),
      click(1),
      click(2),
      click(2, "dblclick"),
    ]);

    await expectToggleCount(page, DAY, 1);
    await expectSelected(page, DAY, true);
    await expectFocused(page, DAY);
  });

  test("a click after the suppress window still toggles", async ({ page }) => {
    await dispatchOnDay(page, DAY, [pointer("pointerdown", 1), pointer("pointerup", 1)]);
    await page.clock.fastForward(800);
    await dispatchOnDay(page, DAY, [click(1)]);

    await expect.poll(async () => countLine(await logText(page), `toggle day=${DAY} before=`)).toBe(2);
    await expect.poll(async () => countLine(await logText(page), `touch-toggle day=${DAY}`)).toBe(1);
    await expectSelected(page, DAY, false);
  });

  test("keyboard Enter inside the suppress window still toggles", async ({ page }) => {
    await dispatchOnDay(page, DAY, [pointer("pointerdown", 1), pointer("pointerup", 1)]);
    await expectToggleCount(page, DAY, 1);
    await expectSelected(page, DAY, true);
    await expect(page.locator(`button[data-day="${DAY}"]`).first()).toBeFocused();

    await page.keyboard.press("Enter");

    await expect.poll(async () => countLine(await logText(page), `toggle day=${DAY} before=`)).toBe(2);
    await expect.poll(async () => countLine(await logText(page), `touch-toggle day=${DAY}`)).toBe(1);
    const text = await logText(page);
    expect(text).not.toContain(`click suppressed day=${DAY} detail=0`);
    await expectSelected(page, DAY, false);
    await expectDatesSummary(page, BASE_DATES);
  });

  test("pointercancel does not toggle", async ({ page }) => {
    await dispatchOnDay(page, DAY, [
      pointer("pointerdown", 1),
      pointer("pointercancel", 1),
      pointer("pointerup", 1),
    ]);
    await flushPaints(page);

    const text = await logText(page);
    expect(countLine(text, `touch-toggle day=${DAY}`)).toBe(0);
    expect(countLine(text, `toggle day=${DAY} before=`)).toBe(0);
    await expectSelected(page, DAY, false);
    await expectDatesSummary(page, BASE_DATES);
  });
});

test.describe("month navigation after a day touch", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(
      !testInfo.project.name.includes("mobile"),
      "month nav after touch is covered on the mobile projects",
    );
  });

  test("next and previous month each change the caption once within 300ms", async ({
    page,
  }) => {
    await openSpecificDates(page);
    const caption = page.locator("span[role='status']");
    const start = pinnedTodayDate();
    const startCaption = monthCaption(start);
    const nextCaption = monthCaption(addMonths(start, 1));
    await expect(caption).toHaveText(startCaption);

    const elapsedNext = await touchDayThenClick(page, TODAY, "Next month");
    expect(elapsedNext).toBeLessThan(300);
    await expect(caption).toHaveText(nextCaption);

    const dayOnNextMonth = await page
      .locator("button[data-day]:not([disabled])")
      .first()
      .getAttribute("data-day");
    expect(dayOnNextMonth).toBeTruthy();
    const elapsedPrev = await touchDayThenClick(page, dayOnNextMonth!, "Previous month");
    expect(elapsedPrev).toBeLessThan(300);
    await expect(caption).toHaveText(startCaption);
  });
});

test.describe("mouse and keyboard", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "desktop mouse and keyboard");
  });

  test("mouse click, double-click, and keyboard Enter/Space toggle", async ({ page }) => {
    await openSpecificDates(page);
    const button = await revealDay(page, DAY);

    await button.click();
    await expectSelected(page, DAY, true);

    await button.click();
    await expectSelected(page, DAY, false);

    await button.dblclick();
    await expectSelected(page, DAY, false);
    await expectDatesSummary(page, BASE_DATES);

    await button.focus();
    await page.keyboard.press("Enter");
    await expectSelected(page, DAY, true);

    await button.focus();
    await page.keyboard.press("Space");
    await expectSelected(page, DAY, false);
    await expectDatesSummary(page, BASE_DATES);
  });
});
