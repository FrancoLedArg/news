import { defineConfig, devices } from '@playwright/test'
import 'dotenv/config'

// scripts/checks.sh sets PORT so the tests never reuse your own dev server on 3000.
const port = Number(process.env.PORT || 3000)
const baseURL = `http://localhost:${port}`

export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], channel: 'chromium' },
    },
  ],
  webServer: {
    command: `pnpm dev --port ${port}`,
    // With an explicit PORT (checks, QA) always start this copy's own server, never a leftover one.
    reuseExistingServer: !process.env.PORT,
    url: baseURL,
    timeout: 180_000,
    // The login only accepts calls from the site's own address (Better Auth's origin check).
    env: { SITE_URL: baseURL },
  },
})
