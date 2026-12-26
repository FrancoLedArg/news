ALTER TABLE "post_versions" ALTER COLUMN "caption" DROP DEFAULT;--> statement-breakpoint
CREATE INDEX "post_categories_category_id_idx" ON "post_categories" ("category_id");--> statement-breakpoint
CREATE INDEX "post_version_categories_category_id_idx" ON "post_version_categories" ("category_id");--> statement-breakpoint
CREATE INDEX "post_versions_post_id_idx" ON "post_versions" ("post_id");--> statement-breakpoint
CREATE INDEX "post_versions_cover_image_id_idx" ON "post_versions" ("cover_image_id");--> statement-breakpoint
CREATE INDEX "posts_published_version_id_idx" ON "posts" ("published_version_id");--> statement-breakpoint
CREATE INDEX "posts_author_id_idx" ON "posts" ("author_id");--> statement-breakpoint
CREATE INDEX "posts_cover_image_id_idx" ON "posts" ("cover_image_id");