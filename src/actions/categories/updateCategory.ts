"use server";

import { and, eq, ne } from "drizzle-orm";
import { updateTag } from "next/cache";
import { returnServerError, returnValidationErrors } from "next-safe-action";

import { db } from "@/lib/db";
import { categories, categoryOldSlugs } from "@/lib/db/schema";
import { adminActionClient } from "@/lib/safeAction";
import { categoryIdSchema, categorySchema } from "@/lib/validation/categories";
import { slugify } from "@/utils/slugify";

export const updateCategory = adminActionClient
  .bindArgsSchemas([categoryIdSchema])
  .inputSchema(categorySchema)
  .action(
    async ({
      parsedInput: { name, description },
      bindArgsParsedInputs: [id],
    }) => {
      const slug = slugify(name);

      await db.transaction(async (tx) => {
        const [saved] = await tx
          .select({ slug: categories.slug })
          .from(categories)
          .where(eq(categories.id, id))
          .for("update");
        if (!saved) returnServerError("La categoría ya no existe.");

        const [taken] = await tx
          .select({ id: categories.id })
          .from(categories)
          .where(and(eq(categories.slug, slug), ne(categories.id, id)));
        if (taken) {
          returnValidationErrors(categorySchema, {
            name: { _errors: ["Ya existe una categoría con ese nombre."] },
          });
        }

        await tx
          .update(categories)
          .set({ name, description: description || null, slug })
          .where(eq(categories.id, id));
        await tx
          .delete(categoryOldSlugs)
          .where(eq(categoryOldSlugs.slug, slug));
        if (saved.slug !== slug) {
          await tx
            .insert(categoryOldSlugs)
            .values({ slug: saved.slug, categoryId: id });
        }
      });

      updateTag("categories");
    },
  );
