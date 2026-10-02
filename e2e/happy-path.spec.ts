import { expect, test, type Page } from "@playwright/test";
import { formatShortDate } from "../src/lib/calendar.ts";
import { END, ONLY_ADA, SHARED, START, pinBrowserToday } from "./dates";
import { pickCreateRange } from "./pick-create-range";

/** Same UTC short date the heatmap chips use (`formatShortDate`, en-US). */
function shortDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

async function submitDays(page: Page, name: string, days: readonly string[]) {
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByLabel("Your display name").fill(name);
  for (const day of days) {
    await page.getByRole("button", { name: day, exact: true }).click();
  }
  await page.getByRole("button", { name: "Submit availability" }).click();
  await expect(page.getByText("Your submission")).toBeVisible();
}

const CREATED_KEY = "moment.created.v1";
const PARTICIPANTS_KEY = "moment.participants.v1";

/** Pre-seeded row that create must leave alone (no backfill, no overwrite). */
const FOREIGN_CREATED = {
  momentId: "foreign-moment-e2e",
  inviteToken: "foreign-token-e2e",
  title: "Leave this alone",
  createdAt: "2020-01-01T00:00:00.000Z",
};

type CreatedRow = {
  momentId: string;
  inviteToken: string;
  title?: string;
  createdAt: string;
};

async function seedForeignCreated(page: Page) {
  await page.evaluate(
    ({ key, row }) => {
      localStorage.setItem(key, JSON.stringify({ [row.momentId]: row }));
    },
    { key: CREATED_KEY, row: FOREIGN_CREATED },
  );
}

/**
 * Create success must write `moment.created.v1` and must not touch
 * `moment.participants.v1`. The invite path is `/m/:inviteToken`.
 */
async function expectCreatedStored(
  page: Page,
  input: {
    title: string;
    inviteToken: string;
    participantsBefore: string | null;
  },
) {
  const stored = await page.evaluate(
    ({ createdKey, participantsKey }) => ({
      created: localStorage.getItem(createdKey),
      participants: localStorage.getItem(participantsKey),
    }),
    { createdKey: CREATED_KEY, participantsKey: PARTICIPANTS_KEY },
  );

  expect(stored.created, `${CREATED_KEY} missing after create`).toBeTruthy();
  const parsed: unknown = JSON.parse(stored.created!);
  expect(parsed && typeof parsed === "object" && !Array.isArray(parsed)).toBe(
    true,
  );
  const store = parsed as Record<string, CreatedRow>;

  const match = Object.entries(store).find(
    ([, row]) => row?.inviteToken === input.inviteToken,
  );
  expect(match, "created row for this invite").toBeTruthy();
  const [key, row] = match!;
  expect(row.momentId.length).toBeGreaterThan(0);
  expect(row.momentId).toBe(key);
  expect(store[row.momentId]).toBe(row);
  expect(row.inviteToken).toBe(input.inviteToken);
  expect(row.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
  expect(row.title).toBe(input.title);

  expect(store[FOREIGN_CREATED.momentId]).toEqual(FOREIGN_CREATED);

  expect(stored.participants).toBe(input.participantsBefore);
  const participants = stored.participants
    ? (JSON.parse(stored.participants) as Record<string, unknown>)
    : {};
  expect(participants[row.momentId]).toBeUndefined();
  expect(participants[row.inviteToken]).toBeUndefined();
}

async function expectUnanimousOverlap(page: Page) {
  await expect(
    page.getByText("2 people have submitted. 2 days work for everyone."),
  ).toBeVisible();

  const chips = page.getByRole("list");
  await expect(chips.getByRole("button")).toHaveCount(SHARED.length);

  for (const day of SHARED) {
    await expect(
      page.getByRole("button", { name: `${day}, 2 of 2 available` }),
    ).toBeEnabled();
    await expect(chips.getByRole("button", { name: shortDate(day) })).toBeVisible();
  }

  await expect(
    page.getByRole("button", { name: `${ONLY_ADA}, 1 of 2 available` }),
  ).toBeEnabled();
  await expect(
    chips.getByRole("button", { name: shortDate(ONLY_ADA) }),
  ).toHaveCount(0);
}

test("creates a moment, shares the link, and shows unanimous overlap", async ({
  page,
  browser,
  baseURL,
}) => {
  const title = `E2E brunch ${Date.now().toString(36)}`;

  await pinBrowserToday(page);
  await page.goto("/en-us");
  await seedForeignCreated(page);
  const participantsBefore = await page.evaluate(
    (key) => localStorage.getItem(key),
    PARTICIPANTS_KEY,
  );
  await page.getByLabel("What are we planning?").fill(title);
  await pickCreateRange(page, START, END);
  await page.getByRole("button", { name: "Create moment & copy link" }).click();

  await expect(page.getByText("Moment created")).toBeVisible();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();

  const inviteUrl = await page.getByLabel("Share this link").inputValue();
  expect(inviteUrl.toLowerCase()).not.toMatch(
    /vercel\.app|supabase\.co|nbdjmbupsqvmyreetixx/,
  );
  const invite = new URL(inviteUrl);
  expect(["localhost", "127.0.0.1", "::1"]).toContain(invite.hostname);
  expect(invite.pathname).toMatch(/^\/m\/[\w-]+$/);
  expect(invite.origin).toBe(new URL(baseURL!).origin);
  const inviteToken = invite.pathname.slice("/m/".length);
  expect(inviteToken.length).toBeGreaterThan(0);
  await expectCreatedStored(page, {
    title,
    inviteToken,
    participantsBefore,
  });

  const copyButton = page.getByRole("button", { name: "Copied!" });
  await expect(copyButton).toBeVisible();
  await copyButton.click();
  const toast = page.getByRole("status");
  await expect(toast).toBeVisible();
  await expect(toast).toHaveText("Link copied");
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(inviteUrl);

  await page.getByRole("link", { name: "Open the moment" }).click();
  await expect(page).toHaveURL(/\/en-us\/m\//);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(
    page.getByText(
      `${formatShortDate(START, "en-us")} — ${formatShortDate(END, "en-us")}`,
      { exact: true },
    ),
  ).toBeVisible();
  await expect(page.getByText(/candidate day/)).toHaveCount(0);
  await submitDays(page, "Ada", [...SHARED, ONLY_ADA]);
  await expect(page.getByText("Ada — 3 days")).toBeVisible();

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
    await expect(bo.getByRole("heading", { name: title })).toBeVisible();
    await submitDays(bo, "Bo", SHARED);
    await expect(bo.getByText("Bo — 2 days")).toBeVisible();
    await expectUnanimousOverlap(bo);

    await page.reload();
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await expectUnanimousOverlap(page);
  } finally {
    await guest.close();
  }
});
