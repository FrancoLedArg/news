import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "posts" ADD COLUMN "highlight" varchar;
  ALTER TABLE "posts" ADD COLUMN "credits" varchar;
  ALTER TABLE "posts" ADD COLUMN "reading_time" numeric;
  ALTER TABLE "_posts_v" ADD COLUMN "version_highlight" varchar;
  ALTER TABLE "_posts_v" ADD COLUMN "version_credits" varchar;
  ALTER TABLE "_posts_v" ADD COLUMN "version_reading_time" numeric;
  ALTER TABLE "images" ADD COLUMN "sizes_wide_url" varchar;
  ALTER TABLE "images" ADD COLUMN "sizes_wide_width" numeric;
  ALTER TABLE "images" ADD COLUMN "sizes_wide_height" numeric;
  ALTER TABLE "images" ADD COLUMN "sizes_wide_mime_type" varchar;
  ALTER TABLE "images" ADD COLUMN "sizes_wide_filesize" numeric;
  ALTER TABLE "images" ADD COLUMN "sizes_wide_filename" varchar;
  ALTER TABLE "images" ADD COLUMN "sizes_portrait_url" varchar;
  ALTER TABLE "images" ADD COLUMN "sizes_portrait_width" numeric;
  ALTER TABLE "images" ADD COLUMN "sizes_portrait_height" numeric;
  ALTER TABLE "images" ADD COLUMN "sizes_portrait_mime_type" varchar;
  ALTER TABLE "images" ADD COLUMN "sizes_portrait_filesize" numeric;
  ALTER TABLE "images" ADD COLUMN "sizes_portrait_filename" varchar;
  ALTER TABLE "images" ADD COLUMN "sizes_landscape_url" varchar;
  ALTER TABLE "images" ADD COLUMN "sizes_landscape_width" numeric;
  ALTER TABLE "images" ADD COLUMN "sizes_landscape_height" numeric;
  ALTER TABLE "images" ADD COLUMN "sizes_landscape_mime_type" varchar;
  ALTER TABLE "images" ADD COLUMN "sizes_landscape_filesize" numeric;
  ALTER TABLE "images" ADD COLUMN "sizes_landscape_filename" varchar;
  ALTER TABLE "images" ADD COLUMN "sizes_square_url" varchar;
  ALTER TABLE "images" ADD COLUMN "sizes_square_width" numeric;
  ALTER TABLE "images" ADD COLUMN "sizes_square_height" numeric;
  ALTER TABLE "images" ADD COLUMN "sizes_square_mime_type" varchar;
  ALTER TABLE "images" ADD COLUMN "sizes_square_filesize" numeric;
  ALTER TABLE "images" ADD COLUMN "sizes_square_filename" varchar;
  ALTER TABLE "images" ADD COLUMN "sizes_full_url" varchar;
  ALTER TABLE "images" ADD COLUMN "sizes_full_width" numeric;
  ALTER TABLE "images" ADD COLUMN "sizes_full_height" numeric;
  ALTER TABLE "images" ADD COLUMN "sizes_full_mime_type" varchar;
  ALTER TABLE "images" ADD COLUMN "sizes_full_filesize" numeric;
  ALTER TABLE "images" ADD COLUMN "sizes_full_filename" varchar;
  CREATE INDEX "images_sizes_wide_sizes_wide_filename_idx" ON "images" USING btree ("sizes_wide_filename");
  CREATE INDEX "images_sizes_portrait_sizes_portrait_filename_idx" ON "images" USING btree ("sizes_portrait_filename");
  CREATE INDEX "images_sizes_landscape_sizes_landscape_filename_idx" ON "images" USING btree ("sizes_landscape_filename");
  CREATE INDEX "images_sizes_square_sizes_square_filename_idx" ON "images" USING btree ("sizes_square_filename");
  CREATE INDEX "images_sizes_full_sizes_full_filename_idx" ON "images" USING btree ("sizes_full_filename");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "images_sizes_wide_sizes_wide_filename_idx";
  DROP INDEX "images_sizes_portrait_sizes_portrait_filename_idx";
  DROP INDEX "images_sizes_landscape_sizes_landscape_filename_idx";
  DROP INDEX "images_sizes_square_sizes_square_filename_idx";
  DROP INDEX "images_sizes_full_sizes_full_filename_idx";
  ALTER TABLE "posts" DROP COLUMN "highlight";
  ALTER TABLE "posts" DROP COLUMN "credits";
  ALTER TABLE "posts" DROP COLUMN "reading_time";
  ALTER TABLE "_posts_v" DROP COLUMN "version_highlight";
  ALTER TABLE "_posts_v" DROP COLUMN "version_credits";
  ALTER TABLE "_posts_v" DROP COLUMN "version_reading_time";
  ALTER TABLE "images" DROP COLUMN "sizes_wide_url";
  ALTER TABLE "images" DROP COLUMN "sizes_wide_width";
  ALTER TABLE "images" DROP COLUMN "sizes_wide_height";
  ALTER TABLE "images" DROP COLUMN "sizes_wide_mime_type";
  ALTER TABLE "images" DROP COLUMN "sizes_wide_filesize";
  ALTER TABLE "images" DROP COLUMN "sizes_wide_filename";
  ALTER TABLE "images" DROP COLUMN "sizes_portrait_url";
  ALTER TABLE "images" DROP COLUMN "sizes_portrait_width";
  ALTER TABLE "images" DROP COLUMN "sizes_portrait_height";
  ALTER TABLE "images" DROP COLUMN "sizes_portrait_mime_type";
  ALTER TABLE "images" DROP COLUMN "sizes_portrait_filesize";
  ALTER TABLE "images" DROP COLUMN "sizes_portrait_filename";
  ALTER TABLE "images" DROP COLUMN "sizes_landscape_url";
  ALTER TABLE "images" DROP COLUMN "sizes_landscape_width";
  ALTER TABLE "images" DROP COLUMN "sizes_landscape_height";
  ALTER TABLE "images" DROP COLUMN "sizes_landscape_mime_type";
  ALTER TABLE "images" DROP COLUMN "sizes_landscape_filesize";
  ALTER TABLE "images" DROP COLUMN "sizes_landscape_filename";
  ALTER TABLE "images" DROP COLUMN "sizes_square_url";
  ALTER TABLE "images" DROP COLUMN "sizes_square_width";
  ALTER TABLE "images" DROP COLUMN "sizes_square_height";
  ALTER TABLE "images" DROP COLUMN "sizes_square_mime_type";
  ALTER TABLE "images" DROP COLUMN "sizes_square_filesize";
  ALTER TABLE "images" DROP COLUMN "sizes_square_filename";
  ALTER TABLE "images" DROP COLUMN "sizes_full_url";
  ALTER TABLE "images" DROP COLUMN "sizes_full_width";
  ALTER TABLE "images" DROP COLUMN "sizes_full_height";
  ALTER TABLE "images" DROP COLUMN "sizes_full_mime_type";
  ALTER TABLE "images" DROP COLUMN "sizes_full_filesize";
  ALTER TABLE "images" DROP COLUMN "sizes_full_filename";`)
}
