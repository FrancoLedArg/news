import { type AnyColumn, sql } from "drizzle-orm";

// The database's default order puts accents and lowercase after the Z.
export function alphabetical(column: AnyColumn) {
  return sql`${column} collate "es-x-icu"`;
}
