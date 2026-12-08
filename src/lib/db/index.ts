import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'

import { env } from '@/config/env'

import * as schema from './schema'

// One pool per process: in development every code reload would otherwise open a new one.
const globalForDb = globalThis as unknown as { pool?: Pool }
const pool = globalForDb.pool ?? new Pool({ connectionString: env.DATABASE_URL })
globalForDb.pool = pool

/** The app's database. Only src/utils/db/ (and tests' clean-up) use it; everything else calls those functions. */
export const db = drizzle({ client: pool, schema })
