import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "staff" ADD COLUMN "access" boolean DEFAULT true;
  ALTER TABLE "readings" ADD COLUMN "social_youtube" varchar;
  ALTER TABLE "readings" ADD COLUMN "social_instagram" varchar;
  ALTER TABLE "readings" ADD COLUMN "social_facebook" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "staff" DROP COLUMN "access";
  ALTER TABLE "readings" DROP COLUMN "social_youtube";
  ALTER TABLE "readings" DROP COLUMN "social_instagram";
  ALTER TABLE "readings" DROP COLUMN "social_facebook";`)
}
