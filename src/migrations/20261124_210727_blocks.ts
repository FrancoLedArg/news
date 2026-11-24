import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_blocks_type" AS ENUM('ad', 'promo');
  CREATE TYPE "public"."enum_blocks_location" AS ENUM('banner', 'side');
  CREATE TABLE "blocks" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"_order" varchar,
  	"type" "enum_blocks_type" DEFAULT 'ad' NOT NULL,
  	"advertiser" varchar,
  	"name" varchar,
  	"title" varchar,
  	"image_id" integer NOT NULL,
  	"link" varchar,
  	"start_date" timestamp(3) with time zone,
  	"end_date" timestamp(3) with time zone,
  	"active" boolean DEFAULT true,
  	"location" "enum_blocks_location" DEFAULT 'side' NOT NULL,
  	"slots" numeric DEFAULT 1,
  	"phone_image_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "images" ADD COLUMN "sizes_side_url" varchar;
  ALTER TABLE "images" ADD COLUMN "sizes_side_width" numeric;
  ALTER TABLE "images" ADD COLUMN "sizes_side_height" numeric;
  ALTER TABLE "images" ADD COLUMN "sizes_side_mime_type" varchar;
  ALTER TABLE "images" ADD COLUMN "sizes_side_filesize" numeric;
  ALTER TABLE "images" ADD COLUMN "sizes_side_filename" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "blocks_id" integer;
  ALTER TABLE "blocks" ADD CONSTRAINT "blocks_image_id_images_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."images"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "blocks" ADD CONSTRAINT "blocks_phone_image_id_images_id_fk" FOREIGN KEY ("phone_image_id") REFERENCES "public"."images"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "blocks__order_idx" ON "blocks" USING btree ("_order");
  CREATE INDEX "blocks_image_idx" ON "blocks" USING btree ("image_id");
  CREATE INDEX "blocks_phone_image_idx" ON "blocks" USING btree ("phone_image_id");
  CREATE INDEX "blocks_updated_at_idx" ON "blocks" USING btree ("updated_at");
  CREATE INDEX "blocks_created_at_idx" ON "blocks" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_blocks_fk" FOREIGN KEY ("blocks_id") REFERENCES "public"."blocks"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "images_sizes_side_sizes_side_filename_idx" ON "images" USING btree ("sizes_side_filename");
  CREATE INDEX "payload_locked_documents_rels_blocks_id_idx" ON "payload_locked_documents_rels" USING btree ("blocks_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "blocks" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "blocks" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_blocks_fk";
  
  DROP INDEX "images_sizes_side_sizes_side_filename_idx";
  DROP INDEX "payload_locked_documents_rels_blocks_id_idx";
  ALTER TABLE "images" DROP COLUMN "sizes_side_url";
  ALTER TABLE "images" DROP COLUMN "sizes_side_width";
  ALTER TABLE "images" DROP COLUMN "sizes_side_height";
  ALTER TABLE "images" DROP COLUMN "sizes_side_mime_type";
  ALTER TABLE "images" DROP COLUMN "sizes_side_filesize";
  ALTER TABLE "images" DROP COLUMN "sizes_side_filename";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "blocks_id";
  DROP TYPE "public"."enum_blocks_type";
  DROP TYPE "public"."enum_blocks_location";`)
}
