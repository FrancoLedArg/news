import "dotenv/config";

import { env } from "@/env";
import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";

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

await db.insert(user).values([
  {
    name: "admin",
    email: "admin@botica.test",
    emailVerified: true,
    role: "admin",
  },
  {
    name: "invitado",
    email: "invitado@botica.test",
    emailVerified: true,
    role: "guest",
  },
]);

console.info(
  "The database is ready: log in at /login as admin@botica.test or invitado@botica.test.",
);
await db.$client.end();
