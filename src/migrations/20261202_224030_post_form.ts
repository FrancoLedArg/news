import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "posts" ADD COLUMN "photo_credit" varchar;
  ALTER TABLE "posts" ADD COLUMN "credits" varchar;
  ALTER TABLE "_posts_v" ADD COLUMN "version_photo_credit" varchar;
  ALTER TABLE "_posts_v" ADD COLUMN "version_credits" varchar;
  ALTER TABLE "_posts_v" ADD COLUMN "autosave" boolean;
  CREATE INDEX "_posts_v_autosave_idx" ON "_posts_v" USING btree ("autosave");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "_posts_v_autosave_idx";
  ALTER TABLE "posts" DROP COLUMN "photo_credit";
  ALTER TABLE "posts" DROP COLUMN "credits";
  ALTER TABLE "_posts_v" DROP COLUMN "version_photo_credit";
  ALTER TABLE "_posts_v" DROP COLUMN "version_credits";
  ALTER TABLE "_posts_v" DROP COLUMN "autosave";`)
}
