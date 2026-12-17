import "dotenv/config";

import { env } from "@/env";
import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import { categories, categoryOldSlugs } from "@/lib/db/schema";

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

await db.insert(categories).values([
  {
    name: "Política",
    slug: "politica",
    description: "El gobierno, la Legislatura y los partidos de la provincia.",
  },
  {
    name: "Deportes",
    slug: "deportes",
    description:
      "Fútbol, básquet y todo el deporte de Santiago: resultados, entrevistas y la agenda de cada fin de semana, del torneo local a la primera división.",
  },
  { name: "Interior", slug: "interior" },
  {
    name: "Cultura",
    slug: "cultura",
    description: "Música, teatro, libros y fiestas populares.",
  },
  {
    name: "Economía",
    slug: "economia",
    description: "Precios, trabajo, campo y comercio.",
  },
]);

const [policiales] = await db
  .insert(categories)
  .values({ name: "Policiales", slug: "policiales" })
  .returning({ id: categories.id });
await db
  .insert(categoryOldSlugs)
  .values({ slug: "seguridad", categoryId: policiales!.id });

console.info(
  "The database is ready: log in at /login as admin@botica.test or invitado@botica.test.",
);
await db.$client.end();
