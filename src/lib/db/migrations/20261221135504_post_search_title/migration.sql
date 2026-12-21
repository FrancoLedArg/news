ALTER TABLE "posts" ADD COLUMN "search_title" text GENERATED ALWAYS AS (trim(both '-' from regexp_replace(lower(regexp_replace(normalize("posts"."title", NFD), '[\u0300-\u036f\u00ad\u061c\u200b-\u200f\u202a-\u202e\u2060-\u206f\u20d0-\u20f0\ufe00-\ufe0f\ufeff]', '', 'g')), '[^a-z0-9]+', '-', 'g'))) STORED NOT NULL;--> statement-breakpoint
-- The search column replaces it.
DROP EXTENSION unaccent;
