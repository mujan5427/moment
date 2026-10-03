import { defineConfig, devices } from "@playwright/test";

import { assertSafeTargets } from "./scripts/smoke-targets.mjs";

/**
 * Browser happy path against the same loopback server as api-smoke.
 * Refuses production Vercel and Supabase before any test runs.
 * The app is started by CI (or locally); this config does not boot it.
 */
const baseURL =
  process.env.E2E_BASE_URL?.trim() ||
  process.env.SMOKE_BASE_URL?.trim() ||
  "http://127.0.0.1:3000";

assertSafeTargets({
  ...process.env,
  SMOKE_BASE_URL: baseURL,
});

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI
    ? [["github"], ["html", { open: "never" }]]
    : [["list"]],
  use: {
    baseURL,
    locale: "en-US",
    timezoneId: "UTC",
    permissions: ["clipboard-read", "clipboard-write"],
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: /slow-date-selection\.spec\.ts/,
    },
    {
      // 390×844 touch WebKit, matching LINE's WKWebView viewport.
      name: "webkit-mobile",
      use: { ...devices["iPhone 12"], permissions: [] },
      testMatch: /(?:slow-date-selection|touch-day-target)\.spec\.ts/,
    },
    {
      // Same slowed-render case on Chromium. CPU throttling alone does not
      // open the stale-selection window; the spec defers the commit instead.
      name: "chromium-mobile",
      use: { ...devices["iPhone 12"], browserName: "chromium" },
      testMatch: /(?:slow-date-selection|touch-day-target)\.spec\.ts/,
    },
  ],
});
