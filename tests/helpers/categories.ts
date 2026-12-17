import { db } from "@/lib/db";
import { categories, categoryOldSlugs } from "@/lib/db/schema";

export async function saveCategory(values: typeof categories.$inferInsert) {
  const [saved] = await db.insert(categories).values(values).returning();
  return saved!;
}

export function savedOldSlugs() {
  return db
    .select({
      slug: categoryOldSlugs.slug,
      categoryId: categoryOldSlugs.categoryId,
    })
    .from(categoryOldSlugs)
    .orderBy(categoryOldSlugs.slug);
}
