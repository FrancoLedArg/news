import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "images" ADD COLUMN "sizes_wide_url" varchar;
  ALTER TABLE "images" ADD COLUMN "sizes_wide_width" numeric;
  ALTER TABLE "images" ADD COLUMN "sizes_wide_height" numeric;
  ALTER TABLE "images" ADD COLUMN "sizes_wide_mime_type" varchar;
  ALTER TABLE "images" ADD COLUMN "sizes_wide_filesize" numeric;
  ALTER TABLE "images" ADD COLUMN "sizes_wide_filename" varchar;
  CREATE INDEX "images_sizes_wide_sizes_wide_filename_idx" ON "images" USING btree ("sizes_wide_filename");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "images_sizes_wide_sizes_wide_filename_idx";
  ALTER TABLE "images" DROP COLUMN "sizes_wide_url";
  ALTER TABLE "images" DROP COLUMN "sizes_wide_width";
  ALTER TABLE "images" DROP COLUMN "sizes_wide_height";
  ALTER TABLE "images" DROP COLUMN "sizes_wide_mime_type";
  ALTER TABLE "images" DROP COLUMN "sizes_wide_filesize";
  ALTER TABLE "images" DROP COLUMN "sizes_wide_filename";`)
}
