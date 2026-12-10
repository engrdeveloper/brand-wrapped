import { defineConfig, devices } from "@playwright/test";

// Runs against scripts/serve.ts: built frontend + Hono API + throwaway local Postgres.
// AI_MODE is forced to mock and PLAYWRIGHT_TEST=1 blocks live AI calls.
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://127.0.0.1:8899",
    viewport: { width: 1280, height: 800 },
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run build && node scripts/serve.ts",
    url: "http://127.0.0.1:8899/api/health",
    env: { PORT: "8899", AI_MODE: "mock", PLAYWRIGHT_TEST: "1" },
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
