import { readFileSync } from "node:fs";

import { sql } from "drizzle-orm";
import { expect, test } from "vitest";

import { env } from "@/env";
import { db } from "@/lib/db";

import { findTablesWithRows } from "../../scripts/database";

test("tests run on their own database", async () => {
  const { rows } = await db.execute<{ name: string }>(
    sql`select current_database() as name`,
  );

  expect(rows[0]?.name).toMatch(/_test$/);
});

test("the test database has every migration applied", async () => {
  const journal = JSON.parse(
    readFileSync("src/lib/db/migrations/meta/_journal.json", "utf8"),
  ) as { entries: unknown[] };

  const { rows } = await db.execute<{ applied: number }>(
    sql`select count(*)::int as applied from drizzle.__drizzle_migrations`,
  );

  expect(rows[0]?.applied).toBe(journal.entries.length);
});

test("the test database starts empty", async () => {
  expect(await findTablesWithRows(env.DATABASE_URL)).toEqual([]);
});
