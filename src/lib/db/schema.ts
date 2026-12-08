import { relations } from 'drizzle-orm'
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core'

import type { PostFields } from '@/utils/postInput'
import type { Dollar, Weather } from '@/utils/readings'

import { user } from './authSchema'

// Staff and their logins: written by the Better Auth CLI (pnpm auth:generate), never by hand.
export * from './authSchema'

/**
 * The whole database (#166, #168; the diagram is linked from #166). Every rule beyond required columns, unique
 * values and foreign keys lives in src/utils/db/. Better Auth's tables (`user` is Staff) are in authSchema.ts.
 */

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date())

/** Uploaded images (#168): one WebP file per image in media/, which never changes. */
export const images = pgTable('images', {
  id: serial('id').primaryKey(),
  filename: text('filename').notNull().unique(),
  alt: text('alt').notNull(),
  width: integer('width').notNull(),
  height: integer('height').notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

/** Sections of the site, listed by name, A to Z. */
export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  slug: text('slug').notNull().unique(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

/** A renamed category's old addresses, which redirect to it. */
export const categoryOldSlugs = pgTable('category_old_slugs', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  categoryId: integer('category_id')
    .notNull()
    .references(() => categories.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

/**
 * A news post. The row is what the site shows; `draft` holds the changes not yet published (#165). Title, summary
 * and cover can be empty while drafting; publishing checks them.
 */
export const posts = pgTable(
  'posts',
  {
    id: serial('id').primaryKey(),
    title: text('title'),
    summary: text('summary'),
    coverImageId: integer('cover_image_id').references(() => images.id),
    coverCaption: text('cover_caption'),
    photoCredit: text('photo_credit'),
    /** Lexical JSON, read through src/utils/postBody.ts. */
    body: jsonb('body'),
    credits: text('credits'),
    // Staff with posts can't be deleted (#167). The post form sets it on create (#177); the seed and tests may leave it empty.
    authorId: integer('author_id').references(() => user.id),
    /** Made from the title until the first publish, then fixed. */
    slug: text('slug').unique(),
    // Not in the #166 diagram: Despublicar takes a post off the site, and publishedAt is set only once.
    /** On the site now (unless in the Papelera). */
    published: boolean('published').notNull().default(false),
    /** Set once, on the first publish. Empty: never published. */
    publishedAt: timestamp('published_at', { withTimezone: true }),
    // Written only through postFormInput (src/utils/postInput.ts); tests may store only the keys they need.
    draft: jsonb('draft').$type<Partial<PostFields>>(),
    /** Set: in the Papelera. */
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('posts_published_at_idx').on(t.publishedAt)],
)

/** A post's categories; position 0 is the main one. */
export const postCategories = pgTable(
  'post_categories',
  {
    postId: integer('post_id')
      .notNull()
      .references(() => posts.id, { onDelete: 'cascade' }),
    // A category in use can't be deleted: its posts move first (#166).
    categoryId: integer('category_id')
      .notNull()
      .references(() => categories.id),
    position: integer('position').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // A link table keeps its pair as its key: an `id` here would make the bare "id" in subqueries on it ambiguous.
    primaryKey({ columns: [t.postId, t.categoryId] }),
    index('post_categories_category_idx').on(t.categoryId),
  ],
)

export const blockType = pgEnum('block_type', ['ad', 'promo', 'widget'])
export const blockLocation = pgEnum('block_location', ['banner', 'side'])
/** The sources the timer checks (`widget_checks`). */
export const widget = pgEnum('widget', ['weather', 'dollar'])
/** The widgets staff can place in the side column (#93): the two sources plus Más leídas, which needs no check. */
export const blockWidget = pgEnum('block_widget', ['weather', 'dollar', 'mostRead'])

/** Ads, own promos and widgets in the banner and the side column. */
export const blocks = pgTable('blocks', {
  id: serial('id').primaryKey(),
  type: blockType('type').notNull(),
  location: blockLocation('location').notNull(),
  /** Order in its place: 1, 2, 3. The ads map renumbers; a restored block goes last. */
  position: integer('position').notNull(),
  advertiser: text('advertiser'),
  name: text('name'),
  widget: blockWidget('widget'),
  link: text('link'),
  /** Argentina days, `YYYY-MM-DD`. */
  startDate: date('start_date', { mode: 'string' }),
  endDate: date('end_date', { mode: 'string' }),
  imageId: integer('image_id').references(() => images.id),
  phoneImageId: integer('phone_image_id').references(() => images.id),
  active: boolean('active').notNull().default(true),
  /** Height in the side column, in square slots. Widgets have a fixed height (`widgetSlots` in src/utils/db/blocks.ts). */
  slots: integer('slots').notNull().default(1),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const socialNetwork = pgEnum('social_network', ['youtube', 'instagram', 'facebook'])

/** The footer's links, one row per network. No row: not shown. */
export const socialLinks = pgTable('social_links', {
  id: serial('id').primaryKey(),
  network: socialNetwork('network').notNull().unique(),
  url: text('url').notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

/** One row per call to SMN or DolarApi (ADR 0013). Kept forever: the last good value, uptime and outages. */
export const widgetChecks = pgTable(
  'widget_checks',
  {
    id: serial('id').primaryKey(),
    widget: widget('widget').notNull(),
    checkedAt: timestamp('checked_at', { withTimezone: true }).notNull(),
    ok: boolean('ok').notNull(),
    /** The numbers the site shows, only when ok. */
    data: jsonb('data').$type<Weather | Dollar>(),
    /** What went wrong, only when not ok. */
    error: text('error'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('widget_checks_widget_checked_at_idx').on(t.widget, t.checkedAt)],
)

// Reader statistics (ADR 0010): running totals per Argentina day, never one row per visit.
const countColumns = () => ({
  id: serial('id').primaryKey(),
  day: date('day', { mode: 'string' }).notNull(),
  kind: text('kind').notNull(),
  key: text('key').notNull(),
  count: integer('count').notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

/** Site-wide daily totals: `kind` is source, device or place. */
export const readerSiteCounts = pgTable('reader_site_counts', countColumns(), (t) => [
  uniqueIndex('reader_site_counts_day_kind_key').on(t.day, t.kind, t.key),
])

/** Daily totals per post: `kind` is source or share. Deleted with the post. */
export const readerPostCounts = pgTable(
  'reader_post_counts',
  {
    ...countColumns(),
    postId: integer('post_id')
      .notNull()
      .references(() => posts.id, { onDelete: 'cascade' }),
  },
  (t) => [
    uniqueIndex('reader_post_counts_day_post_kind_key').on(t.day, t.postId, t.kind, t.key),
    index('reader_post_counts_post_idx').on(t.postId),
  ],
)

// Relations are for queries only; the foreign keys above are the database's own check.
export const postsRelations = relations(posts, ({ one, many }) => ({
  cover: one(images, { fields: [posts.coverImageId], references: [images.id] }),
  author: one(user, { fields: [posts.authorId], references: [user.id] }),
  categories: many(postCategories),
}))

export const postCategoriesRelations = relations(postCategories, ({ one }) => ({
  post: one(posts, { fields: [postCategories.postId], references: [posts.id] }),
  category: one(categories, { fields: [postCategories.categoryId], references: [categories.id] }),
}))

export const categoriesRelations = relations(categories, ({ many }) => ({
  posts: many(postCategories),
  oldSlugs: many(categoryOldSlugs),
}))

export const categoryOldSlugsRelations = relations(categoryOldSlugs, ({ one }) => ({
  category: one(categories, {
    fields: [categoryOldSlugs.categoryId],
    references: [categories.id],
  }),
}))

export const blocksRelations = relations(blocks, ({ one }) => ({
  image: one(images, { fields: [blocks.imageId], references: [images.id] }),
  phoneImage: one(images, { fields: [blocks.phoneImageId], references: [images.id] }),
}))
