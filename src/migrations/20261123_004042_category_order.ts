import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'
import { generateNKeysBetween } from 'payload/shared'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "categories" ADD COLUMN "_order" varchar;
  CREATE INDEX "categories__order_idx" ON "categories" USING btree ("_order");`)

  // Existing categories keep their creation order; without a key they would sort after every new one.
  const { rows } = await db.execute<{ id: number }>(sql`SELECT "id" FROM "categories" ORDER BY "id"`)
  const keys = generateNKeysBetween(null, null, rows.length)
  for (const [i, { id }] of rows.entries()) {
    await db.execute(sql`UPDATE "categories" SET "_order" = ${keys[i]} WHERE "id" = ${id}`)
  }
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX IF EXISTS "categories__order_idx";
  ALTER TABLE "categories" DROP COLUMN "_order";`)
}
