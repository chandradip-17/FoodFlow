import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3187);
/** Set E2E_URL to test a deployed demo instead. The tests place orders and add accounts there; reset the demo data afterwards. */
const remote = process.env.E2E_URL;
const baseURL = remote ?? `http://localhost:${PORT}`;
/** Runs against the production build with its own throwaway database. Uses the installed Edge or Chrome, so nothing is downloaded. */
export default defineConfig({
  testDir: "tests/e2e", outputDir: ".data/e2e-results", timeout: remote ? 90_000 : 45_000, expect: { timeout: remote ? 15_000 : 8_000 }, workers: 3, fullyParallel: true, reporter: "list",
  use: { actionTimeout: 10_000, ...devices["Desktop Edge"], channel: process.env.PW_CHANNEL ?? "msedge", baseURL, trace: "retain-on-failure", viewport: { width: 1280, height: 800 } },
  webServer: remote ? undefined : { command: `npx next start -p ${PORT}`, url: `${baseURL}/api/health`, timeout: 60_000, reuseExistingServer: false, env: { DEMO_MODE: "true", PGLITE_DIR: "memory://", DATABASE_URL: "", APP_URL: baseURL } },
});
