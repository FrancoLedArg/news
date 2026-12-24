CREATE TABLE "deleted_categories" (
	"id" integer PRIMARY KEY,
	"moved_to_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "deleted_categories" ADD CONSTRAINT "deleted_categories_moved_to_id_categories_id_fkey" FOREIGN KEY ("moved_to_id") REFERENCES "categories"("id") ON DELETE CASCADE;