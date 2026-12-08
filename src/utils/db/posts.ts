import {
  and,
  asc,
  desc,
  eq,
  exists,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  notInArray,
  or,
  sql,
  type SQL,
} from 'drizzle-orm'

import { db } from '@/lib/db'
import { categories, images, postCategories, posts } from '@/lib/db/schema'
import { mostRead } from '@/utils/db/readerCounts'
import { refreshSite } from '@/utils/refreshSite'
import { slugify } from '@/utils/slugify'
import { addDays } from '@/utils/stats'

/** On the site: published and not in the Papelera. */
const live = and(eq(posts.published, true), isNull(posts.deletedAt))

const cover = {
  id: images.id,
  filename: images.filename,
  alt: images.alt,
  width: images.width,
  height: images.height,
}
/** The name of the post's first category (#94: every card shows it, even on another category's page). */
const firstCategory = sql<string | null>`(${db
  .select({ name: categories.name })
  .from(postCategories)
  .innerJoin(categories, eq(categories.id, postCategories.categoryId))
  .where(eq(postCategories.postId, posts.id))
  .orderBy(asc(postCategories.position))
  .limit(1)})`
const listColumns = {
  id: posts.id,
  title: posts.title,
  summary: posts.summary,
  slug: posts.slug,
  publishedAt: posts.publishedAt,
  category: firstCategory,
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

/** The post is in the category, as its main one or not. */
function inCategory(categoryId: number) {
  return exists(
    db
      .select()
      .from(postCategories)
      .where(and(eq(postCategories.postId, posts.id), eq(postCategories.categoryId, categoryId))),
  )
}

export type ListPost = Awaited<ReturnType<typeof livePostsPage>>['posts'][number]

/**
 * One page of the Home page or of a category (`categoryId`): live posts, newest first, and how many live posts the
 * list has in all (for the page numbers).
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
  const where = categoryId === undefined ? undefined : inCategory(categoryId)
  const [rows, total] = await Promise.all([
    livePosts(where)
      .limit(perPage)
      .offset((page - 1) * perPage),
    db.$count(posts, and(live, where)),
  ])
  return { posts: rows, total }
}

/**
 * Seguí leyendo (#91), under a post: the 3 newest live posts of its main category, filled with the newest of any
 * category, never the post itself.
 */
export async function keepReadingPosts(post: { id: number; mainCategoryId: number | undefined }) {
  const wanted = 3
  const picked =
    post.mainCategoryId === undefined
      ? []
      : await livePosts(
          and(notInArray(posts.id, [post.id]), inCategory(post.mainCategoryId)),
        ).limit(wanted)
  if (picked.length === wanted) return picked
  const others = await livePosts(notInArray(posts.id, [post.id, ...picked.map((p) => p.id)])).limit(
    wanted - picked.length,
  )
  return [...picked, ...others]
}

/** The list's Estado filter, as the address writes it (`?estado=`); `papelera` is the Papelera (#170). */
export type PostListState = 'borradores' | 'pendientes' | 'publicadas' | 'papelera'

/** Never published. */
const isDraft = isNull(posts.publishedAt)
/** Published once, then changed or taken off the site: work waiting (#105). */
const isPending = and(
  isNotNull(posts.publishedAt),
  or(eq(posts.published, false), isNotNull(posts.draft)),
)
const notTrashed = isNull(posts.deletedAt)
const stateFilters: Record<PostListState, SQL | undefined> = {
  borradores: and(notTrashed, isDraft),
  pendientes: and(notTrashed, isPending),
  publicadas: and(notTrashed, eq(posts.published, true), isNull(posts.draft)),
  papelera: isNotNull(posts.deletedAt),
}
// Lower case without Spanish accents, the same on both sides of the search (ñ stays ñ).
const fold = (value: SQL | string) => sql`translate(lower(${value}), 'áéíóúü', 'aeiouu')`

/**
 * One page of the admin's Notas list, or of the Papelera (`state: 'papelera'`), 25 a page (#170): last edited
 * first (last sent to the Papelera first there), searched by title (`q`), and how many posts the list has in all.
 */
export async function adminPostsPage({
  page,
  q = '',
  state,
  categoryId,
}: {
  page: number
  q?: string
  state?: PostListState
  categoryId?: number
}) {
  const perPage = 25
  const search = q.trim().replace(/[\\%_]/g, '\\$&')
  const where = and(
    state ? stateFilters[state] : notTrashed,
    search ? sql`${fold(sql`${posts.title}`)} like '%' || ${fold(search)} || '%'` : undefined,
    categoryId === undefined ? undefined : inCategory(categoryId),
  )
  const [rows, total] = await Promise.all([
    db
      .select({
        id: posts.id,
        title: posts.title,
        slug: posts.slug,
        published: posts.published,
        publishedAt: posts.publishedAt,
        hasDraft: sql<boolean>`${posts.draft} is not null`,
        deletedAt: posts.deletedAt,
        category: firstCategory,
        cover: { filename: images.filename },
      })
      .from(posts)
      .leftJoin(images, eq(images.id, posts.coverImageId))
      .where(where)
      .orderBy(state === 'papelera' ? desc(posts.deletedAt) : desc(posts.updatedAt), desc(posts.id))
      .limit(perPage)
      .offset((page - 1) * perPage),
    db.$count(posts, where),
  ])
  return {
    perPage,
    total,
    posts: rows.map(({ hasDraft, ...post }) => ({
      ...post,
      state: !post.publishedAt
        ? ('borrador' as const)
        : post.published && !hasDraft
          ? ('publicada' as const)
          : ('pendiente' as const),
      /** On the site now: "Ver en el sitio" (#142). */
      live: post.published && !post.deletedAt,
    })),
  }
}

export type AdminListPost = Awaited<ReturnType<typeof adminPostsPage>>['posts'][number]

/** Sends a post to the Papelera: off the site at once, its address kept (#170). */
export async function trashPost(id: number) {
  await db
    .update(posts)
    .set({ deletedAt: new Date() })
    .where(and(eq(posts.id, id), notTrashed))
  refreshSite()
}

/**
 * Takes posts out of the Papelera. Restaurar brings them back off the site, as borradores (#170); their address,
 * first publish time and unpublished changes stay. Deshacer, right after sending one there, passes `asBefore`.
 */
export async function restorePosts(ids: number[], { asBefore = false } = {}) {
  await db
    .update(posts)
    .set(asBefore ? { deletedAt: null } : { deletedAt: null, published: false })
    .where(and(inArray(posts.id, ids), isNotNull(posts.deletedAt)))
  refreshSite()
}

/** Eliminar para siempre: deletes posts that are in the Papelera, never others (#170). Their visits go too. */
export async function deletePostsForever(ids: number[]) {
  await db.delete(posts).where(and(inArray(posts.id, ids), isNotNull(posts.deletedAt)))
  refreshSite()
}

/** The live post at an address, with its cover, its author's name and its categories (main first), or undefined. */
export async function livePost(slug: string) {
  const post = await db.query.posts.findFirst({
    where: and(live, eq(posts.slug, slug)),
    with: {
      cover: true,
      author: { columns: { name: true } },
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

/**
 * Más leídas (#93): the live posts most read in the last 7 days, most read first, each with its main category's
 * name (null without one) and its first publish time.
 */
export async function mostReadPosts(now: Date, limit = 5) {
  const ranked = await mostRead(now)
  if (ranked.length === 0) return []
  // The ranking leaves out the Papelera, not unpublished posts; read a few spare ones.
  const ids = ranked.slice(0, limit * 2).map((r) => r.post)
  const rows = await livePosts(inArray(posts.id, ids))
  return ids.flatMap((id) => rows.filter((p) => p.id === id)).slice(0, limit)
}

export type MostReadPost = Awaited<ReturnType<typeof mostReadPosts>>[number]

/** Borradores plus Pendientes (#141): posts with work to finish, outside the Papelera. The menu and start screen show it. */
export const openPostsCount = () => db.$count(posts, and(notTrashed, or(isDraft, isPending)))

/**
 * Posts that went up (between two Argentina days, both included, or by id), outside the Papelera, oldest first,
 * with their category names, main one first: what the statistics page (#112) ranks.
 */
export function postsForStats(filter: { from: string; to: string } | { ids: number[] }) {
  const which =
    'ids' in filter
      ? inArray(posts.id, filter.ids)
      : // Argentina has no summer time: its days are always UTC−3.
        and(
          gte(posts.publishedAt, new Date(`${filter.from}T00:00:00-03:00`)),
          lt(posts.publishedAt, new Date(`${addDays(filter.to, 1)}T00:00:00-03:00`)),
        )
  return db
    .select({
      id: posts.id,
      title: posts.title,
      slug: posts.slug,
      published: posts.published,
      publishedAt: sql<Date>`${posts.publishedAt}`.mapWith(posts.publishedAt),
      categories: sql<string[]>`coalesce((${db
        .select({ names: sql`array_agg(${categories.name} order by ${postCategories.position})` })
        .from(postCategories)
        .innerJoin(categories, eq(categories.id, postCategories.categoryId))
        .where(eq(postCategories.postId, posts.id))}), '{}')`,
    })
    .from(posts)
    .where(and(which, isNotNull(posts.publishedAt), isNull(posts.deletedAt)))
    .orderBy(asc(posts.publishedAt), asc(posts.id))
}

export type StatsPost = Awaited<ReturnType<typeof postsForStats>>[number]

type NewPost = {
  title: string
  summary: string
  coverImageId?: number | null
  coverCaption?: string
  photoCredit?: string
  body?: unknown
  credits?: string
  /** The staff member who wrote it. */
  authorId?: number
  /** The first is the main one. */
  categoryIds: number[]
  /** Set: the post is published, first at this time. */
  publishedAt?: Date
  /** False with `publishedAt`: published once, then taken off the site (Despublicar). */
  published?: boolean
  /**
   * Changes not yet published (a Pendiente when the post is published). shortcut: any shape until #177 fixes it;
   * deleting a category reads its categories as `categoryIds`, main first.
   */
  draft?: unknown
  /** Set: the post is in the Papelera. */
  deletedAt?: Date
}

/**
 * Creates a post, published when `publishedAt` is given; its address is made from the title. shortcut: no checks
 * yet, for the seed and tests; ticket 5 (#177) adds the form's save, publish and draft rules here.
 */
export async function addPost({ categoryIds, publishedAt, published, ...values }: NewPost) {
  const post = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(posts)
      .values({
        ...values,
        slug: slugify(values.title),
        published: published ?? Boolean(publishedAt),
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
