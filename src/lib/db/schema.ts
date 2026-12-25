import { type SQL, sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  integer,
  jsonb,
  primaryKey,
  snakeCase,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import { emptyBody, type PostBody } from "../validation/postBody";

import { user } from "./authSchema";

export const categories = snakeCase.table("categories", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: text().notNull(),
  description: text(),
  slug: text().notNull().unique(),
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp({ withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

export const categoryOldSlugs = snakeCase.table("category_old_slugs", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  slug: text().notNull().unique(),
  categoryId: integer()
    .notNull()
    .references(() => categories.id, { onDelete: "cascade" }),
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp({ withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

// Where the posts of a deleted category went, for a form that still holds it.
export const deletedCategories = snakeCase.table("deleted_categories", {
  id: integer().primaryKey(),
  movedToId: integer()
    .notNull()
    .references(() => categories.id, { onDelete: "cascade" }),
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp({ withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

// One file each in the media folder, already in its final size.
export const images = snakeCase.table("images", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  filename: text().notNull().unique(),
  alt: text().notNull(),
  width: integer().notNull(),
  height: integer().notNull(),
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp({ withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

// The working copy: what staff last wrote. Readers only ever see its published version.
export const posts = snakeCase.table("posts", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  authorId: integer()
    .notNull()
    .references(() => user.id),
  title: text().notNull().default(""),
  // The title as slugify writes it, so the search compares it with a slugified query.
  searchTitle: text()
    .notNull()
    .generatedAlwaysAs(
      (): SQL =>
        sql`trim(both '-' from regexp_replace(lower(regexp_replace(normalize(${posts.title}, NFD), '[\\u0300-\\u036f\\u00ad\\u061c\\u200b-\\u200f\\u202a-\\u202e\\u2060-\\u206f\\u20d0-\\u20f0\\ufe00-\\ufe0f\\ufeff]', '', 'g')), '[^a-z0-9]+', '-', 'g'))`,
    ),
  summary: text().notNull().default(""),
  coverImageId: integer().references(() => images.id),
  caption: text().notNull().default(""),
  body: jsonb().$type<PostBody>().notNull().default(emptyBody),
  publishedVersionId: integer().references((): AnyPgColumn => postVersions.id),
  slug: text().unique(),
  firstPublishedAt: timestamp({ withTimezone: true }),
  hasChanges: boolean().notNull().default(false),
  trashedAt: timestamp({ withTimezone: true }),
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp({ withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

export const postCategories = snakeCase.table(
  "post_categories",
  {
    postId: integer()
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    categoryId: integer()
      .notNull()
      .references(() => categories.id),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp({ withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [primaryKey({ columns: [table.postId, table.categoryId] })],
);

// A frozen copy of a post, made at each publish.
export const postVersions = snakeCase.table("post_versions", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  postId: integer()
    .notNull()
    .references(() => posts.id, { onDelete: "cascade" }),
  title: text().notNull(),
  summary: text().notNull(),
  coverImageId: integer().references(() => images.id),
  caption: text().notNull().default(""),
  body: jsonb().$type<PostBody>().notNull(),
  createdById: integer()
    .notNull()
    .references(() => user.id),
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp({ withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

export const postVersionCategories = snakeCase.table(
  "post_version_categories",
  {
    versionId: integer()
      .notNull()
      .references(() => postVersions.id, { onDelete: "cascade" }),
    categoryId: integer()
      .notNull()
      .references(() => categories.id),
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp({ withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [primaryKey({ columns: [table.versionId, table.categoryId] })],
);
