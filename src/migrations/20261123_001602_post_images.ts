import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "images" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"alt" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric,
  	"sizes_card_url" varchar,
  	"sizes_card_width" numeric,
  	"sizes_card_height" numeric,
  	"sizes_card_mime_type" varchar,
  	"sizes_card_filesize" numeric,
  	"sizes_card_filename" varchar,
  	"sizes_large_url" varchar,
  	"sizes_large_width" numeric,
  	"sizes_large_height" numeric,
  	"sizes_large_mime_type" varchar,
  	"sizes_large_filesize" numeric,
  	"sizes_large_filename" varchar,
  	"sizes_link_preview_url" varchar,
  	"sizes_link_preview_width" numeric,
  	"sizes_link_preview_height" numeric,
  	"sizes_link_preview_mime_type" varchar,
  	"sizes_link_preview_filesize" numeric,
  	"sizes_link_preview_filename" varchar
  );
  
  ALTER TABLE "posts" ADD COLUMN "cover_image_id" integer;
  ALTER TABLE "posts" ADD COLUMN "cover_caption" varchar;
  ALTER TABLE "_posts_v" ADD COLUMN "version_cover_image_id" integer;
  ALTER TABLE "_posts_v" ADD COLUMN "version_cover_caption" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "images_id" integer;
  CREATE INDEX "images_updated_at_idx" ON "images" USING btree ("updated_at");
  CREATE INDEX "images_created_at_idx" ON "images" USING btree ("created_at");
  CREATE UNIQUE INDEX "images_filename_idx" ON "images" USING btree ("filename");
  CREATE INDEX "images_sizes_card_sizes_card_filename_idx" ON "images" USING btree ("sizes_card_filename");
  CREATE INDEX "images_sizes_large_sizes_large_filename_idx" ON "images" USING btree ("sizes_large_filename");
  CREATE INDEX "images_sizes_link_preview_sizes_link_preview_filename_idx" ON "images" USING btree ("sizes_link_preview_filename");
  ALTER TABLE "posts" ADD CONSTRAINT "posts_cover_image_id_images_id_fk" FOREIGN KEY ("cover_image_id") REFERENCES "public"."images"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_posts_v" ADD CONSTRAINT "_posts_v_version_cover_image_id_images_id_fk" FOREIGN KEY ("version_cover_image_id") REFERENCES "public"."images"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_images_fk" FOREIGN KEY ("images_id") REFERENCES "public"."images"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "posts_cover_image_idx" ON "posts" USING btree ("cover_image_id");
  CREATE INDEX "_posts_v_version_version_cover_image_idx" ON "_posts_v" USING btree ("version_cover_image_id");
  CREATE INDEX "payload_locked_documents_rels_images_id_idx" ON "payload_locked_documents_rels" USING btree ("images_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "images" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "images" CASCADE;
  ALTER TABLE "posts" DROP CONSTRAINT IF EXISTS "posts_cover_image_id_images_id_fk";
  
  ALTER TABLE "_posts_v" DROP CONSTRAINT IF EXISTS "_posts_v_version_cover_image_id_images_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_images_fk";
  
  DROP INDEX "posts_cover_image_idx";
  DROP INDEX "_posts_v_version_version_cover_image_idx";
  DROP INDEX "payload_locked_documents_rels_images_id_idx";
  ALTER TABLE "posts" DROP COLUMN "cover_image_id";
  ALTER TABLE "posts" DROP COLUMN "cover_caption";
  ALTER TABLE "_posts_v" DROP COLUMN "version_cover_image_id";
  ALTER TABLE "_posts_v" DROP COLUMN "version_cover_caption";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "images_id";`)
}
