import { defineConfig, devices } from "@playwright/test";

const executablePath = process.env.PW_CHROMIUM_PATH;
const MOCK_PORT = 4010;
const APP_PORT = 3100;
const baseURL = `http://localhost:${APP_PORT}`;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL,
    ...devices["Desktop Chrome"],
    launchOptions: executablePath ? { executablePath } : {},
  },
  webServer: [
    {
      command: "node tests/e2e/mock-github.mjs",
      port: MOCK_PORT,
      env: { MOCK_GITHUB_PORT: String(MOCK_PORT) },
      reuseExistingServer: !process.env.CI,
    },
    {
      // A production build, so the test sees real status codes and caching.
      // Variables set here win over .env, which Next.js never overrides.
      command: `npm run build && npm run start -- -p ${APP_PORT}`,
      url: baseURL,
      timeout: 240_000,
      env: {
        GITHUB_API_URL: `http://localhost:${MOCK_PORT}`,
        GITHUB_TOKEN: "e2e-dummy",
        DATABASE_URL:
          process.env.DATABASE_URL ??
          "postgres://githolo:githolo@localhost:5432/githolo",
      },
      reuseExistingServer: !process.env.CI,
    },
  ],
});
