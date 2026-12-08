import { and, asc, desc, eq, exists, inArray, isNull, type SQL } from 'drizzle-orm'

import { db } from '@/lib/db'
import { images, postCategories, posts } from '@/lib/db/schema'
import { mostRead } from '@/utils/db/readerCounts'
import { refreshSite } from '@/utils/refreshSite'
import { slugify } from '@/utils/slugify'

/** On the site: published and not in the Papelera. */
const live = and(eq(posts.published, true), isNull(posts.deletedAt))

const cover = {
  id: images.id,
  filename: images.filename,
  alt: images.alt,
  width: images.width,
  height: images.height,
}
const listColumns = {
  id: posts.id,
  title: posts.title,
  summary: posts.summary,
  slug: posts.slug,
  cover,
}

/** Live posts for a list, newest first; with a cover image when they have one. */
function livePosts(where: SQL | undefined) {
  return db
    .select(listColumns)
    .from(posts)
    .leftJoin(images, eq(images.id, posts.coverImageId))
    .where(and(live, where))
    .orderBy(desc(posts.publishedAt), desc(posts.id))
    .$dynamic()
}

export type ListPost = Awaited<ReturnType<typeof livePostsPage>>['posts'][number]

/**
 * One page of the Home page or of a category (`categoryId`): live posts, newest first, and whether there is a next
 * page.
 */
export async function livePostsPage({
  page,
  perPage,
  categoryId,
}: {
  page: number
  perPage: number
  categoryId?: number
}) {
  const inCategory =
    categoryId === undefined
      ? undefined
      : exists(
          db
            .select()
            .from(postCategories)
            .where(
              and(eq(postCategories.postId, posts.id), eq(postCategories.categoryId, categoryId)),
            ),
        )
  // One more than a page tells whether there is a next one.
  const rows = await livePosts(inCategory)
    .limit(perPage + 1)
    .offset((page - 1) * perPage)
  return { posts: rows.slice(0, perPage), hasNextPage: rows.length > perPage }
}

/** The live post at an address, with its cover and its categories (main first), or undefined. */
export async function livePost(slug: string) {
  const post = await db.query.posts.findFirst({
    where: and(live, eq(posts.slug, slug)),
    with: {
      cover: true,
      categories: {
        orderBy: asc(postCategories.position),
        with: { category: { columns: { id: true, name: true, slug: true } } },
      },
    },
  })
  if (!post) return undefined
  const { categories, ...rest } = post
  return { ...rest, categories: categories.map((c) => c.category) }
}

/** Más leídas (#93): the live posts most read in the last 7 days, most read first. */
export async function mostReadPosts(now: Date, limit = 5) {
  const ranked = await mostRead(now)
  if (ranked.length === 0) return []
  // The ranking leaves out the Papelera, not unpublished posts; read a few spare ones.
  const ids = ranked.slice(0, limit * 2).map((r) => r.post)
  const rows = await livePosts(inArray(posts.id, ids))
  return ids.flatMap((id) => rows.filter((p) => p.id === id)).slice(0, limit)
}

type NewPost = {
  title: string
  summary: string
  coverImageId?: number | null
  coverCaption?: string
  photoCredit?: string
  body?: unknown
  credits?: string
  /** The first is the main one. */
  categoryIds: number[]
  /** Set: the post is published, first at this time. */
  publishedAt?: Date
}

/**
 * Creates a post, published when `publishedAt` is given; its address is made from the title. shortcut: no checks
 * yet, for the seed and tests; ticket 5 (#177) adds the form's save, publish and draft rules here.
 */
export async function addPost({ categoryIds, publishedAt, ...values }: NewPost) {
  const post = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(posts)
      .values({
        ...values,
        slug: slugify(values.title),
        published: Boolean(publishedAt),
        publishedAt,
      })
      .returning()
    if (categoryIds.length > 0) {
      await tx
        .insert(postCategories)
        .values(
          categoryIds.map((categoryId, position) => ({ postId: row.id, categoryId, position })),
        )
    }
    return row
  })
  refreshSite()
  return post
}
