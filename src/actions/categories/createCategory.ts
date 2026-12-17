"use server";

import { updateTag } from "next/cache";
import { returnValidationErrors } from "next-safe-action";

import { db } from "@/lib/db";
import { categories } from "@/lib/db/schema";
import { adminActionClient } from "@/lib/safeAction";
import { categorySchema } from "@/lib/validation/categories";
import { slugify } from "@/utils/slugify";

export const createCategory = adminActionClient
  .inputSchema(categorySchema)
  .action(async ({ parsedInput: { name, description } }) => {
    const [created] = await db
      .insert(categories)
      .values({ name, description: description || null, slug: slugify(name) })
      .onConflictDoNothing({ target: categories.slug })
      .returning({ id: categories.id });

    if (!created) {
      returnValidationErrors(categorySchema, {
        name: { _errors: ["Ya existe una categoría con ese nombre."] },
      });
    }

    updateTag("categories");
  });
