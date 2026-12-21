import { db } from "@/lib/db";
import { categories } from "@/lib/db/schema";

export async function saveCategory(values: typeof categories.$inferInsert) {
  const [saved] = await db.insert(categories).values(values).returning();
  return saved!;
}

export function savedOldSlugs() {
  return db.query.categoryOldSlugs.findMany({
    columns: { slug: true, categoryId: true },
    orderBy: { slug: "asc" },
  });
}
