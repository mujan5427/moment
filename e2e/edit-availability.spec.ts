import { expect, test } from "@playwright/test";
import { pickCreateRange } from "./pick-create-range";

const START = "2026-10-01";
const END = "2026-10-07";
const FIRST = "2026-10-02";
const NEXT = ["2026-10-05", "2026-10-06"] as const;
const OUTSIDE = "2026-10-08";

test("edits a submission and keeps days outside the range disabled", async ({
  page,
}) => {
  const title = `E2E edit ${Date.now().toString(36)}`;

  await page.goto("/en-us");
  await page.getByLabel("What are we planning?").fill(title);
  await pickCreateRange(page, START, END);
  await page.getByRole("button", { name: "Create moment & copy link" }).click();
  await expect(page.getByText("Moment created")).toBeVisible();
  await page.getByRole("link", { name: "Open the moment" }).click();

  await page.getByLabel("Your display name").fill("Ada");
  await page.getByRole("button", { name: FIRST, exact: true }).click();
  await expect(page.getByRole("button", { name: OUTSIDE, exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Submit availability" }).click();

  await expect(page.getByText("Ada — 1 day")).toBeVisible();
  await expect(
    page.getByText("1 person has submitted. 1 day works for everyone."),
  ).toBeVisible();

  await page.getByRole("button", { name: `${FIRST}, 1 of 1 available` }).click();
  const dialog = page.getByRole("dialog", { name: `Details for ${FIRST}` });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Ada")).toBeVisible();
  await dialog.getByRole("button", { name: "Edit my dates" }).click();
  await expect(dialog).toBeHidden();

  await expect(page.getByLabel("Your display name")).toHaveValue("Ada");
  await expect(page.getByRole("button", { name: FIRST, exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("button", { name: OUTSIDE, exact: true })).toBeDisabled();

  await page.getByRole("button", { name: FIRST, exact: true }).click();
  for (const day of NEXT) {
    await page.getByRole("button", { name: day, exact: true }).click();
  }
  await page.getByRole("button", { name: "Save changes" }).click();

  await expect(page.getByText("Ada — 2 days")).toBeVisible();
  await expect(
    page.getByText("1 person has submitted. 2 days work for everyone."),
  ).toBeVisible();
  for (const day of NEXT) {
    await expect(
      page.getByRole("button", { name: `${day}, 1 of 1 available` }),
    ).toBeEnabled();
  }
  await expect(
    page.getByRole("button", { name: `${FIRST}, 0 of 1 available` }),
  ).toBeDisabled();
});
