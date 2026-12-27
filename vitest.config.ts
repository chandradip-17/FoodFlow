import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    include: ["tests/{unit,integration}/**/*.test.ts"],
    // Every file gets its own process and its own in-memory Postgres, migrated and seeded from scratch.
    pool: "forks", maxWorkers: 4,
    env: { DEMO_MODE: "true", PGLITE_DIR: "memory://", DATABASE_URL: "", AI_PROVIDER: "", RAZORPAY_KEY_ID: "" },
    testTimeout: 20_000, hookTimeout: 60_000,
  },
});
