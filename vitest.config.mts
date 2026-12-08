import { defineConfig } from 'vitest/config'
import tsconfigPaths from 'vite-tsconfig-paths'
import 'dotenv/config'

import { switchToTestDatabase } from './tests/helpers/testDatabase'

// Before the workers start, so they and the global setup all get the test database.
switchToTestDatabase()
// The image tests write and delete files: never in the media/ folder of your dev server.
process.env.MEDIA_DIR = 'tests/.media'

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: 'node',
    // Database tests share one database (DATABASE_URL) and empty it; in parallel they would wipe each other's rows.
    fileParallelism: false,
    globalSetup: ['./tests/helpers/migrateTestDatabase.ts'],
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
