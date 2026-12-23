-- The texts were plain strings: each line that says something becomes a paragraph.
UPDATE "posts" SET "body" = jsonb_build_object('root', jsonb_build_object('type', 'root', 'children', coalesce(
	(
		SELECT jsonb_agg(jsonb_build_object('type', 'paragraph', 'children', jsonb_build_array(jsonb_build_object('type', 'text', 'text', "line", 'format', 0))) ORDER BY "position")
		FROM regexp_split_to_table("body" #>> '{}', '\r\n|\r|\n') WITH ORDINALITY AS "lines"("line", "position")
		WHERE "line" ~ '\S'
	),
	'[{"type":"paragraph","children":[]}]'
))) WHERE jsonb_typeof("body") IS DISTINCT FROM 'object';--> statement-breakpoint
UPDATE "post_versions" SET "body" = jsonb_build_object('root', jsonb_build_object('type', 'root', 'children', coalesce(
	(
		SELECT jsonb_agg(jsonb_build_object('type', 'paragraph', 'children', jsonb_build_array(jsonb_build_object('type', 'text', 'text', "line", 'format', 0))) ORDER BY "position")
		FROM regexp_split_to_table("body" #>> '{}', '\r\n|\r|\n') WITH ORDINALITY AS "lines"("line", "position")
		WHERE "line" ~ '\S'
	),
	'[{"type":"paragraph","children":[]}]'
))) WHERE jsonb_typeof("body") IS DISTINCT FROM 'object';
