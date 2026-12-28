// playwright.config.ts
// Phase 4c (#200): end-to-end tests against a PRODUCTION build (`next build`,
// then `next start`), with an isolated in-memory MongoDB. Chromium only.
// See e2e/CLAUDE.md for how the harness keeps real data and secrets out.
//
// `npm run test:e2e` expects an existing `.next` build: in CI the e2e step
// reuses the build the `typecheck-and-build` job just made; locally, run
// `npm run build` first (placeholder env, `.env.local` moved out).

import { defineConfig, devices } from "@playwright/test";

import { E2E_BASE_URL } from "./e2e/support/constants";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  outputDir: "./test-results",
  // Each spec seeds its own uniquely named users/documents, so files can run in
  // parallel against the one shared server + database.
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI
    ? [["list"], ["github"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: E2E_BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Starts the memory server, then `next start` with an explicit env
    // (e2e/support/server.ts explains why this is not done in globalSetup).
    command: "npx tsx e2e/support/server.ts",
    url: `${E2E_BASE_URL}/api/auth/ok`,
    // NEVER attach to a server that is already running (e.g. a `next dev`
    // booted from the real .env.local): if the dedicated port is taken,
    // Playwright fails the run instead.
    reuseExistingServer: false,
    timeout: 120_000,
    stdout: "pipe",
    stderr: "pipe",
    // SIGTERM (not Playwright's default SIGKILL) so the wrapper can stop the
    // memory server, which deletes its temporary database directory.
    gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
  },
});
