import path from 'node:path'

import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Client } from 'pg'

/**
 * Creates the database in `url` when it is missing (each worktree and test run uses its own; production's comes from
 * Docker Compose), then applies the migrations in src/lib/db/migrations it has not had yet. Runs at app start
 * (src/instrumentation.ts), before tests and before the seed. A failure throws, so the app never runs on an old schema.
 */
export async function migrateDatabase(url: string) {
  // eslint-disable-next-line no-restricted-properties -- set by Node and Next, not a setting; tests and the seed run this without env.ts
  if (process.env.NODE_ENV !== 'production') await createIfMissing(url)
  const client = new Client({ connectionString: url })
  await client.connect()
  try {
    await migrate(drizzle({ client }), {
      // The Docker image copies this folder next to server.js (Dockerfile).
      migrationsFolder: path.join(process.cwd(), 'src/lib/db/migrations'),
    })
  } finally {
    await client.end()
  }
}

async function createIfMissing(url: string) {
  const name = decodeURIComponent(new URL(url).pathname.slice(1))
  const server = new URL(url)
  server.pathname = '/postgres'
  const admin = new Client({ connectionString: server.toString() })
  await admin.connect()
  try {
    const { rowCount } = await admin.query('select 1 from pg_database where datname = $1', [name])
    // A name can't be a query parameter; quote it as an identifier.
    if (!rowCount) await admin.query(`create database "${name.replaceAll('"', '""')}"`)
  } finally {
    await admin.end()
  }
}
