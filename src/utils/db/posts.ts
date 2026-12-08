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
  ne,
  notInArray,
  or,
  sql,
  type SQL,
} from 'drizzle-orm'
import { isDeepStrictEqual } from 'node:util'
import type * as z from 'zod'

import { db, type Tx } from '@/lib/db'
import { categories, images, postCategories, posts, user } from '@/lib/db/schema'
import { imageColumns, imagesByIds } from '@/utils/db/images'
import { imageUrl } from '@/utils/imageUrl'
import { photoIds, safeBody } from '@/utils/postBody'
import { type PostFields, postFields, postFormInput } from '@/utils/postInput'
import { missingToPublish } from '@/utils/postMissing'
import { postState } from '@/utils/postState'
import { refreshSite } from '@/utils/refreshSite'
import { Refused } from '@/utils/refused'
import { slugify } from '@/utils/slugify'
import { addDays, dayStart } from '@/utils/argentinaTime'

/** On the site: published and not in the Papelera. */
const live = and(eq(posts.published, true), isNull(posts.deletedAt))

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
  cover: imageColumns,
  /** The author's name (Home's first card, #160), or null. */
  author: user.name,
}

/** Live posts for a list, newest first; with a cover image when they have one. */
function livePosts(where: SQL | undefined) {
  return db
    .select(listColumns)
    .from(posts)
    .leftJoin(images, eq(images.id, posts.coverImageId))
    .leftJoin(user, eq(user.id, posts.authorId))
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
type PostListState = 'borradores' | 'pendientes' | 'publicadas' | 'papelera'

// The state rule of src/utils/postState.ts, in SQL: keep both in step.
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
      state: postState({ ...post, hasDraft }),
      /** On the site now: "Ver en el sitio" (#142). */
      live: post.published && !post.deletedAt,
    })),
  }
}

/** Sends a post to the Papelera: off the site at once, its address kept (#170). */
export async function trashPost(id: number) {
  await db
    .update(posts)
    .set({ deletedAt: new Date() })
    .where(and(eq(posts.id, id), notTrashed))
  refreshSite()
}

/**
 * Takes posts out of the Papelera. Restaurar brings them back as Borradores (#142, #170): off the site, never
 * published, their latest changes (`draft`) in the row; their address stays. Deshacer, right after sending one
 * there, passes `asBefore`: back exactly as they were.
 */
export async function restorePosts(ids: number[], { asBefore = false } = {}) {
  const trashed = and(inArray(posts.id, ids), isNotNull(posts.deletedAt))
  if (asBefore) await db.update(posts).set({ deletedAt: null }).where(trashed)
  else {
    await db.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(posts)
        .where(and(trashed, isNotNull(posts.draft)))
      for (const row of rows) {
        const saved = rowFields(row, await categoryIdsOf(row.id))
        await writeRow(tx, row.id, postFields.parse({ ...saved, ...row.draft }))
      }
      await tx
        .update(posts)
        .set({ deletedAt: null, published: false, publishedAt: null, draft: null })
        .where(trashed)
    })
  }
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

/** These live posts, as lists show them, in the order of `ids` (Más leídas). */
export async function livePostsByIds(ids: number[]) {
  if (ids.length === 0) return []
  const rows = await livePosts(inArray(posts.id, ids))
  return ids.flatMap((id) => rows.filter((p) => p.id === id))
}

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
      : and(
          gte(posts.publishedAt, dayStart(filter.from)),
          lt(posts.publishedAt, dayStart(addDays(filter.to, 1))),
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
   * Changes not yet published (a Pendiente when the post is published). The form saves PostFields
   * (src/utils/postInput.ts); tests may pass only the keys they need.
   */
  draft?: Partial<PostFields>
  /** Set: the post is in the Papelera. */
  deletedAt?: Date
}

/**
 * Creates a post, published when `publishedAt` is given; its address is made from the title, without `freeSlug`, so
 * two posts with one title collide. No checks: for the seed and tests only; the post form uses savePost/publishPost.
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

const refused = {
  body: 'El texto tiene partes que el sitio no puede mostrar.',
  image: 'Una de las fotos ya no existe. Súbala de nuevo.',
  category: 'Una de las categorías ya no existe.',
  gone: 'La nota ya no existe.',
  trashed: 'La nota está en la Papelera.',
}

/** The title's address, or the next free `-2`, `-3`… Posts in the Papelera keep theirs, so they count (#142). */
async function freeSlug(tx: Tx, title: string, id?: number) {
  const base = slugify(title)
  if (!base) return null
  const rows = await tx
    .select({ slug: posts.slug })
    .from(posts)
    .where(
      and(
        // slugify leaves only a-z, 0-9 and "-": nothing LIKE reads as a pattern.
        or(eq(posts.slug, base), sql`${posts.slug} like ${`${base}-%`}`),
        id === undefined ? undefined : ne(posts.id, id),
      ),
    )
  const taken = new Set(rows.map((p) => p.slug))
  let slug = base
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`
  return slug
}

/**
 * The safety check of every save, autosave included (#169): a text with only our parts and `http(s)` links, and
 * photos, cover and categories that exist. A refused save throws Refused.
 */
async function checkSafe(fields: PostFields) {
  let photos: number[] = []
  if (fields.body !== null) {
    try {
      if (!safeBody.safeParse(fields.body).success) throw new Refused(refused.body)
      photos = photoIds(fields.body)
    } catch (error) {
      // An absurdly deep text overflows the check's stack: refused too.
      if (error instanceof RangeError) throw new Refused(refused.body)
      throw error
    }
  }
  const imageIds = [...new Set([...photos, ...(fields.coverImageId ? [fields.coverImageId] : [])])]
  const [found, categoryCount] = await Promise.all([
    imagesByIds(imageIds),
    fields.categoryIds.length
      ? db.$count(categories, inArray(categories.id, fields.categoryIds))
      : 0,
  ])
  if (found.length !== imageIds.length) throw new Refused(refused.image)
  if (categoryCount !== new Set(fields.categoryIds).size) throw new Refused(refused.category)
}

/** The fields the form edits, as the row has them. */
const rowFields = (row: typeof posts.$inferSelect, categoryIds: number[]): PostFields => ({
  title: row.title ?? '',
  summary: row.summary ?? '',
  categoryIds,
  coverImageId: row.coverImageId,
  coverCaption: row.coverCaption ?? '',
  photoCredit: row.photoCredit ?? '',
  body: row.body ?? null,
  credits: row.credits ?? '',
})

/** Writes the form's fields to the row and its categories (main first). */
async function writeRow(
  tx: Tx,
  id: number,
  { categoryIds, ...fields }: PostFields,
  slug?: string | null,
) {
  await tx
    .update(posts)
    .set({ ...fields, ...(slug === undefined ? {} : { slug }) })
    .where(eq(posts.id, id))
  await tx.delete(postCategories).where(eq(postCategories.postId, id))
  if (categoryIds.length > 0) {
    await tx
      .insert(postCategories)
      .values(categoryIds.map((categoryId, position) => ({ postId: id, categoryId, position })))
  }
}

async function categoryIdsOf(id: number) {
  const rows = await db
    .select({ id: postCategories.categoryId })
    .from(postCategories)
    .where(eq(postCategories.postId, id))
    .orderBy(asc(postCategories.position))
  return rows.map((r) => r.id)
}

/**
 * The post form's autosave (#170). Without `id` it creates the post, signed by `authorId`. Before the first
 * publish it writes the row, its address following the title; after, it writes `draft` only, so the site doesn't
 * change until Publicar cambios. Draft saves don't refresh the site (#166). A refused save throws Refused.
 */
export async function savePost(input: z.input<typeof postFormInput>, authorId: number) {
  const { id, ...fields } = postFormInput.parse(input)
  await checkSafe(fields)
  if (id === undefined) {
    return db.transaction(async (tx) => {
      const slug = await freeSlug(tx, fields.title)
      const [row] = await tx.insert(posts).values({ authorId, slug }).returning({ id: posts.id })
      await writeRow(tx, row.id, fields)
      return { id: row.id, slug, hasDraft: false }
    })
  }
  const [row] = await db.select().from(posts).where(eq(posts.id, id))
  if (!row) throw new Refused(refused.gone)
  if (row.deletedAt) throw new Refused(refused.trashed)
  if (row.publishedAt) {
    // Changed back to what is published: nothing waits any more.
    const same = isDeepStrictEqual(fields, rowFields(row, await categoryIdsOf(id)))
    await db
      .update(posts)
      .set({ draft: same ? null : fields })
      .where(eq(posts.id, id))
    return { id, slug: row.slug, hasDraft: !same }
  }
  const slug = await db.transaction(async (tx) => {
    const free = await freeSlug(tx, fields.title, id)
    await writeRow(tx, id, fields, free)
    return free
  })
  return { id, slug, hasDraft: false }
}

/** A post's row with its author, and the fields the form edits: the changes in `draft` on top of the row. */
async function rowAndFields(id: number) {
  const row = await db.query.posts.findFirst({
    where: eq(posts.id, id),
    with: { author: { columns: { name: true } } },
  })
  if (!row) return undefined
  // Drafts are whole PostFields (the form saves them all); the row fills in for a partial test fixture.
  const fields = row.draft
    ? postFields.parse({ ...rowFields(row, await categoryIdsOf(id)), ...row.draft })
    : rowFields(row, await categoryIdsOf(id))
  return { row, fields }
}

/**
 * A post as the form shows it: the unpublished changes (`draft`) on top of the row, its author's name, its state
 * (Borrador, Pendiente, Publicada, as the list words them) and its cover image with its address. Undefined when it
 * doesn't exist.
 */
export async function postForEdit(id: number) {
  const found = await rowAndFields(id)
  if (!found) return undefined
  const { row, fields } = found
  const [[cover], photos] = await Promise.all([
    fields.coverImageId ? imagesByIds([fields.coverImageId]) : [],
    imagesByIds(photoIds(fields.body)),
  ])
  const hasDraft = row.draft !== null
  return {
    id,
    ...fields,
    cover: cover ? { ...cover, url: imageUrl(cover) } : null,
    /** The images the text's Foto cards show, loaded once for the editor (#169). */
    photos: photos.map((image) => ({ ...image, url: imageUrl(image) })),
    slug: row.slug,
    author: row.author?.name ?? null,
    published: row.published,
    publishedAt: row.publishedAt,
    hasDraft,
    deletedAt: row.deletedAt,
    state: postState({ ...row, hasDraft }),
  }
}

export type PostForEdit = NonNullable<Awaited<ReturnType<typeof postForEdit>>>

/** A post outside the Papelera, or Refused. */
async function editable(id: number) {
  const post = await postForEdit(id)
  if (!post) throw new Refused(refused.gone)
  if (post.deletedAt) throw new Refused(refused.trashed)
  return post
}

/**
 * Publicar, and Publicar cambios (#106): the changes waiting in `draft` go into the row, and the post goes on the
 * site. Its first publish time and address are set once. A post missing what the site needs stays as it is: the
 * answer lists what is missing (the "Falta" words), empty when it went up, and the first publish time.
 */
export async function publishPost(id: number, now = new Date()) {
  const post = await editable(id)
  const missing = missingToPublish(post).map((m) => m.label)
  if (missing.length > 0) return { missing, publishedAt: post.publishedAt }
  const publishedAt = post.publishedAt ?? now
  await db.transaction(async (tx) => {
    await writeRow(tx, id, postFields.parse(post))
    await tx
      .update(posts)
      .set({ draft: null, published: true, publishedAt })
      .where(eq(posts.id, id))
  })
  refreshSite()
  return { missing, publishedAt }
}

/** Descartar: drops the changes waiting in `draft`; the post stays as published (#106). The site doesn't change. */
export async function discardDraft(id: number) {
  await editable(id)
  await db.update(posts).set({ draft: null }).where(eq(posts.id, id))
}

/** Despublicar: off the site at once, keeping its address, first publish time and changes (#143). */
export async function unpublishPost(id: number) {
  await editable(id)
  await db.update(posts).set({ published: false }).where(eq(posts.id, id))
  refreshSite()
}

/**
 * Vista previa (#108): the post as the site's post page reads it (`livePost`'s shape), with the changes waiting in
 * `draft` on top, published or not. Undefined when it doesn't exist or is in the Papelera.
 */
export async function previewPost(id: number) {
  const found = await rowAndFields(id)
  if (!found || found.row.deletedAt) return undefined
  const { row, fields } = found
  const [[cover], picked] = await Promise.all([
    fields.coverImageId ? imagesByIds([fields.coverImageId]) : [],
    fields.categoryIds.length
      ? db
          .select({ id: categories.id, name: categories.name, slug: categories.slug })
          .from(categories)
          .where(inArray(categories.id, fields.categoryIds))
      : [],
  ])
  return {
    id,
    title: fields.title,
    summary: fields.summary,
    slug: row.slug,
    publishedAt: row.publishedAt,
    body: fields.body,
    credits: fields.credits,
    coverCaption: fields.coverCaption,
    photoCredit: fields.photoCredit,
    cover: cover ?? null,
    author: row.author,
    categories: fields.categoryIds.flatMap((c) => picked.filter((p) => p.id === c)),
  }
}
