import { and, asc, eq, exists, inArray, ne, or, sql, type AnyColumn } from 'drizzle-orm'

import { db } from '@/lib/db'
import { categories, categoryOldSlugs, postCategories, posts } from '@/lib/db/schema'
import { categoryInput, type CategoryInput } from '@/utils/categoryInput'
import { refreshSite } from '@/utils/refreshSite'
import { slugify } from '@/utils/slugify'

const menuColumns = { id: categories.id, name: categories.name, slug: categories.slug }

/** Every category, empty ones too (#94), by name, A to Z (#166). */
export function categoriesAZ() {
  return db.select(menuColumns).from(categories).orderBy(asc(categories.name), asc(categories.id))
}

/** The category at an address, or undefined. */
export async function categoryBySlug(slug: string) {
  const [category] = await db.select().from(categories).where(eq(categories.slug, slug))
  return category
}

/** The category an old address of a renamed category now leads to, or undefined. */
export async function categoryByOldSlug(slug: string) {
  const [row] = await db
    .select(menuColumns)
    .from(categoryOldSlugs)
    .innerJoin(categories, eq(categories.id, categoryOldSlugs.categoryId))
    .where(eq(categoryOldSlugs.slug, slug))
  return row
}

/** The draft's categories (unpublished changes, main first), or undefined when it has none. */
function draftCategoryIds(draft: unknown): number[] | undefined {
  const ids = (draft as { categoryIds?: unknown } | null)?.categoryIds
  return Array.isArray(ids) ? ids.filter(Number.isInteger) : undefined
}

/** The draft's categories include `category`. */
const draftUses = (category: number | AnyColumn) =>
  sql`${posts.draft} -> 'categoryIds' @> to_jsonb(${category}::int)`

/**
 * The post uses the category, in its row or in its unpublished changes (#110). Papelera posts too, on purpose: these
 * are the posts a delete must move (#145), so the Notas count can differ from the site's.
 */
const usedBy = (category: number | AnyColumn) =>
  or(
    exists(
      db
        .select()
        .from(postCategories)
        .where(and(eq(postCategories.postId, posts.id), eq(postCategories.categoryId, category))),
    ),
    draftUses(category),
  )

/** The admin list (#110): every category A to Z, with how many posts use it (Notas). */
export function categoriesForAdmin() {
  return db
    .select({
      id: categories.id,
      name: categories.name,
      description: categories.description,
      slug: categories.slug,
      posts: db.$count(posts, usedBy(categories.id)),
    })
    .from(categories)
    .orderBy(asc(categories.name), asc(categories.id))
}

/**
 * The category form (#110): the category, its old addresses, how many posts use it, and, for the delete box, how
 * many of those already use each other category (`shared[otherId]`). Undefined when it doesn't exist.
 */
export async function categoryForEdit(id: number) {
  const [category] = await db.select().from(categories).where(eq(categories.id, id))
  if (!category) return undefined
  const [oldSlugs, used] = await Promise.all([
    db
      .select({ slug: categoryOldSlugs.slug })
      .from(categoryOldSlugs)
      .where(eq(categoryOldSlugs.categoryId, id))
      .orderBy(asc(categoryOldSlugs.slug)),
    db
      .select({
        draft: posts.draft,
        categoryIds: sql<
          number[]
        >`array(select ${postCategories.categoryId} from ${postCategories} where ${postCategories.postId} = ${posts.id})`,
      })
      .from(posts)
      .where(usedBy(id)),
  ])
  const shared: Record<number, number> = {}
  for (const post of used) {
    for (const other of new Set([...post.categoryIds, ...(draftCategoryIds(post.draft) ?? [])]))
      if (other !== id) shared[other] = (shared[other] ?? 0) + 1
  }
  return { ...category, oldSlugs: oldSlugs.map((o) => o.slug), posts: used.length, shared }
}

/** A rule a category save or delete broke, in Spanish for staff (#170). Actions show its message. */
export class CategoryError extends Error {}

export const nameTaken = 'Ya existe una categoría con ese nombre.'
const gone = 'La categoría ya no existe.'

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

/**
 * Gives `slug` to category `id`: refused when another category has it; an old address with the same slug now
 * belongs to the live one, so it stops redirecting elsewhere.
 */
async function claimSlug(tx: Tx, slug: string, id?: number) {
  const [taken] = await tx
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.slug, slug), id === undefined ? undefined : ne(categories.id, id)))
  if (taken) throw new CategoryError(nameTaken)
  await tx.delete(categoryOldSlugs).where(eq(categoryOldSlugs.slug, slug))
}

/** Creates a category (the admin list, and a guest from the post form); its address is made from the name. */
export async function addCategory(input: CategoryInput) {
  const { name, description } = categoryInput.parse(input)
  const slug = slugify(name)
  const category = await db.transaction(async (tx) => {
    await claimSlug(tx, slug)
    const [row] = await tx
      .insert(categories)
      .values({ name, description: description || null, slug })
      .returning()
    return row
  })
  refreshSite()
  return category
}

/**
 * Saves the category form. A new name moves the address; the old one keeps leading here (category_old_slugs), as
 * old shared links live for years.
 */
export async function updateCategory(id: number, input: CategoryInput) {
  const { name, description } = categoryInput.parse(input)
  const slug = slugify(name)
  const category = await db.transaction(async (tx) => {
    const [current] = await tx.select().from(categories).where(eq(categories.id, id)).for('update')
    if (!current) throw new CategoryError(gone)
    if (current.slug !== slug) {
      await claimSlug(tx, slug, id)
      await tx.insert(categoryOldSlugs).values({ slug: current.slug, categoryId: id })
    }
    const [row] = await tx
      .update(categories)
      .set({ name, description: description || null, slug })
      .where(eq(categories.id, id))
      .returning()
    return row
  })
  refreshSite()
  return category
}

/**
 * Deletes a category (#110, #166). One with posts is refused unless `moveTo` names another category: then, in one
 * transaction, that one replaces it in every post (rows, unpublished changes, the Papelera), in the same place in
 * the post's list, never twice; and its addresses, old ones too, lead to `moveTo`.
 */
export async function deleteCategory(id: number, moveTo?: number) {
  const target = moveTo === id ? undefined : moveTo
  await db.transaction(async (tx) => {
    const [category] = await tx.select().from(categories).where(eq(categories.id, id)).for('update')
    if (!category) throw new CategoryError(gone)
    if (target === undefined) {
      if ((await tx.$count(posts, usedBy(id))) > 0)
        throw new CategoryError('Tiene notas: elija a qué categoría pasarlas.')
    } else {
      const [chosen] = await tx
        .select({ id: categories.id })
        .from(categories)
        .where(eq(categories.id, target))
        .for('update')
      if (!chosen) throw new CategoryError('La categoría elegida ya no existe.')

      // Posts already in the target: it takes the deleted one's place when that came first, then the deleted one goes.
      await tx.execute(
        sql`update ${postCategories} t set position = least(t.position, d.position) from ${postCategories} d
            where t.post_id = d.post_id and t.category_id = ${target} and d.category_id = ${id}`,
      )
      await tx
        .delete(postCategories)
        .where(
          and(
            eq(postCategories.categoryId, id),
            inArray(
              postCategories.postId,
              tx
                .select({ id: postCategories.postId })
                .from(postCategories)
                .where(eq(postCategories.categoryId, target)),
            ),
          ),
        )
      await tx
        .update(postCategories)
        .set({ categoryId: target })
        .where(eq(postCategories.categoryId, id))

      const drafts = await tx
        .select({ id: posts.id, draft: posts.draft })
        .from(posts)
        .where(draftUses(id))
      for (const post of drafts) {
        // A Set keeps the first of each, so a target already listed later just drops the deleted one.
        const ids = new Set(draftCategoryIds(post.draft)!.map((c) => (c === id ? target : c)))
        await tx
          .update(posts)
          .set({ draft: { ...(post.draft as object), categoryIds: [...ids] } })
          .where(eq(posts.id, post.id))
      }

      await tx
        .update(categoryOldSlugs)
        .set({ categoryId: target })
        .where(eq(categoryOldSlugs.categoryId, id))
      await tx.insert(categoryOldSlugs).values({ slug: category.slug, categoryId: target })
    }
    await tx.delete(categories).where(eq(categories.id, id))
  })
  refreshSite()
}
