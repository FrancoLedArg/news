import { seedDemo } from '../../scripts/seedData'

import { emptyDatabase } from './db'

/**
 * Browser tests start from the `pnpm seed` data (scripts/seedData.ts), put in through src/utils/db/: posts are
 * newest first, the first one published an hour before `now`.
 */
export async function seedSite(now = new Date()) {
  await emptyDatabase()
  return seedDemo(now)
}
