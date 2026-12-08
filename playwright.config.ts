import { defineConfig, devices } from '@playwright/test'
import 'dotenv/config'

import { switchToTestDatabase } from './tests/helpers/testDatabase'

// Browser tests empty and seed the database: the dev server they start and the tests share the test database.
switchToTestDatabase('_e2e')
// The seed and the upload tests write images: never in the media/ folder of your dev server.
process.env.MEDIA_DIR = 'tests/.media-e2e'

// Never 3000: the tests start their own server on the test database, next to yours (scripts/checks.sh uses 3100).
const port = Number(process.env.PORT || 3001)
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
    // Always this copy's own server on the test database, never a leftover one.
    reuseExistingServer: false,
    url: baseURL,
    timeout: 180_000,
    env: { SITE_URL: baseURL, DATABASE_URL: process.env.DATABASE_URL! },
  },
})
