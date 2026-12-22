import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";

import { testDatabaseUrl } from "./tests/helpers/testDatabase";

// Before the global setup and the dev server start, so they both use the test database and photos folder.
process.env.DATABASE_URL = testDatabaseUrl(process.env.DATABASE_URL!, "_e2e");
process.env.MEDIA_DIR = "tests/.media_e2e";

// Not 3000, the port `pnpm dev` uses.
const port = Number(process.env.PORT || 3001);
const siteURL = `http://localhost:${port}`;
const adminURL = `http://admin.localhost:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1,
  globalSetup: [
    "./tests/helpers/testDatabase.ts",
    "./tests/helpers/emptyTestMedia.ts",
  ],
  reporter: "list",
  use: {
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "site",
      testDir: "./tests/e2e/site",
      use: { ...devices["Desktop Chrome"], baseURL: siteURL },
    },
    {
      name: "admin",
      testDir: "./tests/e2e/admin",
      use: { ...devices["Desktop Chrome"], baseURL: adminURL },
    },
  ],
  webServer: {
    command: `pnpm dev --port ${port}`,
    url: siteURL,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      SITE_URL: siteURL,
      ADMIN_URL: adminURL,
      DATABASE_URL: process.env.DATABASE_URL,
      MEDIA_DIR: process.env.MEDIA_DIR,
    },
  },
});
