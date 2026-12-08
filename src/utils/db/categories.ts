import { asc, eq } from 'drizzle-orm'

import { db } from '@/lib/db'
import { categories, categoryOldSlugs } from '@/lib/db/schema'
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

/**
 * Creates a category; its address is made from the name. shortcut: no near-duplicate check, renames or old
 * addresses yet; ticket 7 (#179) adds them here.
 */
export async function addCategory({ name, description }: { name: string; description?: string }) {
  const [category] = await db
    .insert(categories)
    .values({ name, description, slug: slugify(name) })
    .returning()
  refreshSite()
  return category
}
