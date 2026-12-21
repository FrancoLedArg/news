import { relations } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import { user } from "./authSchema";

export const categories = pgTable("categories", {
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

export const categoryOldSlugs = pgTable("category_old_slugs", {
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

export const categoriesRelations = relations(categories, ({ many }) => ({
  oldSlugs: many(categoryOldSlugs),
  posts: many(postCategories),
  versions: many(postVersionCategories),
}));

export const categoryOldSlugsRelations = relations(
  categoryOldSlugs,
  ({ one }) => ({
    category: one(categories, {
      fields: [categoryOldSlugs.categoryId],
      references: [categories.id],
    }),
  }),
);

// The working copy: what staff last wrote. Readers only ever see its published version.
export const posts = pgTable("posts", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  authorId: integer()
    .notNull()
    .references(() => user.id),
  title: text().notNull().default(""),
  summary: text().notNull().default(""),
  body: jsonb(),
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

export const postCategories = pgTable(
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
export const postVersions = pgTable("post_versions", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  postId: integer()
    .notNull()
    .references(() => posts.id, { onDelete: "cascade" }),
  title: text().notNull(),
  summary: text().notNull(),
  body: jsonb(),
  createdById: integer()
    .notNull()
    .references(() => user.id),
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp({ withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

export const postVersionCategories = pgTable(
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

export const postsRelations = relations(posts, ({ one, many }) => ({
  author: one(user, { fields: [posts.authorId], references: [user.id] }),
  publishedVersion: one(postVersions, {
    fields: [posts.publishedVersionId],
    references: [postVersions.id],
  }),
  categories: many(postCategories),
  versions: many(postVersions, { relationName: "versions" }),
}));

export const postCategoriesRelations = relations(postCategories, ({ one }) => ({
  post: one(posts, { fields: [postCategories.postId], references: [posts.id] }),
  category: one(categories, {
    fields: [postCategories.categoryId],
    references: [categories.id],
  }),
}));

export const postVersionsRelations = relations(
  postVersions,
  ({ one, many }) => ({
    post: one(posts, {
      fields: [postVersions.postId],
      references: [posts.id],
      relationName: "versions",
    }),
    createdBy: one(user, {
      fields: [postVersions.createdById],
      references: [user.id],
    }),
    categories: many(postVersionCategories),
  }),
);

export const postVersionCategoriesRelations = relations(
  postVersionCategories,
  ({ one }) => ({
    version: one(postVersions, {
      fields: [postVersionCategories.versionId],
      references: [postVersions.id],
    }),
    category: one(categories, {
      fields: [postVersionCategories.categoryId],
      references: [categories.id],
    }),
  }),
);
