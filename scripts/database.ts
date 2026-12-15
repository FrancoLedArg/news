import { execFileSync } from "node:child_process";

import { Client } from "pg";

import { env } from "../src/env";

async function withClient<T>(url: string, run: (client: Client) => Promise<T>) {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

async function createDatabaseIfMissing(url: string) {
  const target = new URL(url);
  const name = decodeURIComponent(target.pathname.slice(1));
  // A database is created from the server's built-in `postgres` database.
  target.pathname = "/postgres";
  await withClient(target.toString(), async (server) => {
    const { rowCount } = await server.query(
      "select 1 from pg_database where datname = $1",
      [name],
    );
    if (rowCount) return;
    // In production a missing database means a wrong DATABASE_URL, never one to create.
    if (env.NODE_ENV === "production") {
      throw new Error(
        `The database "${name}" does not exist. Production never creates it: check DATABASE_URL.`,
      );
    }
    await server.query(`create database ${server.escapeIdentifier(name)}`);
  });
}

function applyMigrations(url: string) {
  execFileSync("pnpm", ["exec", "drizzle-kit", "migrate"], {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: url },
  });
}

export async function findTablesWithRows(url: string) {
  return withClient(url, async (client) => {
    const { rows: tables } = await client.query<{ name: string }>(
      "select tablename as name from pg_tables where schemaname = 'public'",
    );
    const tablesWithRows: string[] = [];
    for (const { name } of tables) {
      const { rowCount } = await client.query(
        `select 1 from ${client.escapeIdentifier(name)} limit 1`,
      );
      if (rowCount) tablesWithRows.push(name);
    }
    return tablesWithRows;
  });
}

export async function emptyTables(url: string) {
  await withClient(url, async (client) => {
    const { rows } = await client.query<{ name: string }>(
      "select tablename as name from pg_tables where schemaname = 'public'",
    );
    if (rows.length === 0) return;
    const tables = rows.map(({ name }) => client.escapeIdentifier(name));
    await client.query(
      `truncate ${tables.join(", ")} restart identity cascade`,
    );
  });
}

export async function migrateDatabase(url: string) {
  await createDatabaseIfMissing(url);
  applyMigrations(url);
}

export async function resetDatabase(url: string) {
  await createDatabaseIfMissing(url);
  await withClient(url, (client) =>
    client.query(
      "drop schema if exists drizzle cascade; drop schema public cascade; create schema public;",
    ),
  );
  applyMigrations(url);
}
