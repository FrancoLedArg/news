ALTER TABLE "post_versions" ALTER COLUMN "body" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "posts" ALTER COLUMN "body" SET DEFAULT '{"root":{"type":"root","children":[{"type":"paragraph","children":[]}]}}';--> statement-breakpoint
ALTER TABLE "posts" ALTER COLUMN "body" SET NOT NULL;