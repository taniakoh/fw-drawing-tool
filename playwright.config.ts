import { defineConfig } from "@playwright/test";

// End-to-end tests (e2e/): the built app in a real browser, talking to the real server and a real database.
// Every test starts its own server on a free port with its own temporary database (e2e/support/app.ts), so nothing
// here can touch staging or data/fw.db.
export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/support/build.ts",
  fullyParallel: true,
  workers: 4,
  // Usually well under 30 s each; the long Guided walk-through needs more on a busy PC.
  timeout: 90_000,
  expect: { timeout: 10_000 },
  forbidOnly: !!process.env.CI,
  reporter: [["list"]],
  use: {
    // Microsoft Edge comes with Windows, so there is no browser to download.
    channel: "msedge",
    // C&C's office screens
    viewport: { width: 1366, height: 768 },
    locale: "en-SG",
    timezoneId: "Asia/Singapore",
    actionTimeout: 20_000,
    // see where a failed test stopped: test-results/
    screenshot: "only-on-failure",
  },
});
