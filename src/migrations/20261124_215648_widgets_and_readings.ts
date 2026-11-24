import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_blocks_widget" AS ENUM('weather', 'dollar');
  ALTER TYPE "public"."enum_blocks_type" ADD VALUE 'widget';
  CREATE TABLE "readings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"weather_temperature" numeric,
  	"weather_high" numeric,
  	"weather_low" numeric,
  	"weather_sky" varchar,
  	"weather_read_at" timestamp(3) with time zone,
  	"dollar_oficial_buy" numeric,
  	"dollar_oficial_sell" numeric,
  	"dollar_oficial_price_at" timestamp(3) with time zone,
  	"dollar_blue_buy" numeric,
  	"dollar_blue_sell" numeric,
  	"dollar_blue_price_at" timestamp(3) with time zone,
  	"dollar_read_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "blocks" ALTER COLUMN "image_id" DROP NOT NULL;
  ALTER TABLE "blocks" ADD COLUMN "widget" "enum_blocks_widget";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "readings" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "readings" CASCADE;
  ALTER TABLE "blocks" ALTER COLUMN "type" SET DATA TYPE text;
  ALTER TABLE "blocks" ALTER COLUMN "type" SET DEFAULT 'ad'::text;
  DROP TYPE "public"."enum_blocks_type";
  CREATE TYPE "public"."enum_blocks_type" AS ENUM('ad', 'promo');
  ALTER TABLE "blocks" ALTER COLUMN "type" SET DEFAULT 'ad'::"public"."enum_blocks_type";
  ALTER TABLE "blocks" ALTER COLUMN "type" SET DATA TYPE "public"."enum_blocks_type" USING "type"::"public"."enum_blocks_type";
  ALTER TABLE "blocks" ALTER COLUMN "image_id" SET NOT NULL;
  ALTER TABLE "blocks" DROP COLUMN "widget";
  DROP TYPE "public"."enum_blocks_widget";`)
}
