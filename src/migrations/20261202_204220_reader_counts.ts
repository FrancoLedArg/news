import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "reader_site_counts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"day" varchar NOT NULL,
  	"kind" varchar NOT NULL,
  	"key" varchar NOT NULL,
  	"count" integer NOT NULL
  );
  
  CREATE TABLE "reader_post_counts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"day" varchar NOT NULL,
  	"kind" varchar NOT NULL,
  	"key" varchar NOT NULL,
  	"count" integer NOT NULL,
  	"post_id" integer NOT NULL
  );
  
  ALTER TABLE "reader_post_counts" ADD CONSTRAINT "reader_post_counts_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "reader_site_counts_day_kind_key" ON "reader_site_counts" USING btree ("day","kind","key");
  CREATE UNIQUE INDEX "reader_post_counts_day_post_kind_key" ON "reader_post_counts" USING btree ("day","post_id","kind","key");
  CREATE INDEX "reader_post_counts_post_idx" ON "reader_post_counts" USING btree ("post_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "reader_site_counts" CASCADE;
  DROP TABLE "reader_post_counts" CASCADE;`)
}
