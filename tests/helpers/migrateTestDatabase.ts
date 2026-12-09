import 'dotenv/config'

import { migrateDatabase } from '../../src/lib/db/migrate'

/** Vitest's global setup: the test database (DATABASE_URL) exists and has every migration before any test runs. */
export default async function setup() {
  await migrateDatabase(process.env.DATABASE_URL!)
}
