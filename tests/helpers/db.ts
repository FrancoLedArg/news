import { sql } from 'drizzle-orm'

import { db } from '@/lib/db'

/**
 * Deletes every row of every table and restarts the IDs, so a test starts from an empty database. Only for tests:
 * they then fill it through the src/utils/db/ functions, never raw SQL.
 */
export async function emptyDatabase() {
  const { rows } = await db.execute<{ tablename: string }>(
    sql`select tablename from pg_tables where schemaname = 'public'`,
  )
  if (rows.length === 0) return
  const tables = rows.map((r) => `"${r.tablename}"`).join(', ')
  await db.execute(sql.raw(`truncate ${tables} restart identity cascade`))
}
