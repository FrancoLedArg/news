import "dotenv/config";

import { env } from "@/env";

import { findTablesWithRows, migrateDatabase } from "./database";

if (env.NODE_ENV === "production") {
  console.error(
    "pnpm seed only runs in development: it would add fake data to the real site.",
  );
  process.exit(1);
}

await migrateDatabase(env.DATABASE_URL);

const tablesWithRows = await findTablesWithRows(env.DATABASE_URL);
if (tablesWithRows.length > 0) {
  console.error(
    `The database already has data in: ${tablesWithRows.join(", ")}.`,
  );
  console.error("To start over, drop it first:");
  console.error(
    "  docker compose exec postgres dropdb -U news --force <database name>",
  );
  process.exit(1);
}

console.info("The database is ready. No feature has seed data yet.");
