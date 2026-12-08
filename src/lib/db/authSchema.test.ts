import { getTableColumns, getTableName, is } from 'drizzle-orm'
import { PgTable } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'

import * as authSchema from './authSchema'

// The Better Auth CLI writes authSchema.ts (pnpm auth:generate); its names must stay snake_case like ours (#167).
// If this fails after a Better Auth update, fix the names through the `fields` options in src/lib/auth, not by hand.
describe('Better Auth tables', () => {
  const tables = Object.values(authSchema as Record<string, unknown>).filter(
    (value): value is PgTable => is(value, PgTable),
  )

  it('are the four default ones', () => {
    expect(tables.map(getTableName).sort()).toEqual(['account', 'session', 'user', 'verification'])
  })

  it('use snake_case column names', () => {
    for (const table of tables)
      for (const column of Object.values(getTableColumns(table)))
        expect(column.name, `${getTableName(table)}.${column.name}`).toMatch(/^[a-z]+(_[a-z]+)*$/)
  })
})
