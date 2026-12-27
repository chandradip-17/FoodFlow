import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3187);
const baseURL = `http://localhost:${PORT}`;
/** Runs against the production build with its own throwaway database. Uses the installed Edge or Chrome, so nothing is downloaded. */
export default defineConfig({
  testDir: "tests/e2e", outputDir: ".data/e2e-results", timeout: 45_000, expect: { timeout: 8_000 }, workers: 3, fullyParallel: true, reporter: "list",
  use: { actionTimeout: 10_000, ...devices["Desktop Edge"], channel: process.env.PW_CHANNEL ?? "msedge", baseURL, trace: "retain-on-failure", viewport: { width: 1280, height: 800 } },
  webServer: { command: `npx next start -p ${PORT}`, url: `${baseURL}/api/health`, timeout: 60_000, reuseExistingServer: false, env: { DEMO_MODE: "true", PGLITE_DIR: "memory://", DATABASE_URL: "", APP_URL: baseURL } },
});
