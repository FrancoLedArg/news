"use server";

import { eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { returnValidationErrors } from "next-safe-action";

import { db } from "@/lib/db";
import { categories, categoryOldSlugs } from "@/lib/db/schema";
import { adminActionClient } from "@/lib/safeAction";
import { categorySchema } from "@/lib/validation/categories";
import { slugify } from "@/utils/slugify";

export const createCategory = adminActionClient
  .inputSchema(categorySchema)
  .action(async ({ parsedInput: { name, description } }) => {
    const slug = slugify(name);

    const id = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(categories)
        .values({ name, description: description || null, slug })
        .onConflictDoNothing({ target: categories.slug })
        .returning({ id: categories.id });

      if (!created) {
        returnValidationErrors(categorySchema, {
          name: { _errors: ["Ya existe una categoría con ese nombre."] },
        });
      }

      await tx.delete(categoryOldSlugs).where(eq(categoryOldSlugs.slug, slug));
      return created.id;
    });

    updateTag("categories");
    return { id };
  });
