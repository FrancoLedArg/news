"use server";

import { eq, inArray, sql } from "drizzle-orm";
import { updateTag } from "next/cache";
import { notFound } from "next/navigation";
import { returnValidationErrors } from "next-safe-action";

import { db } from "@/lib/db";
import {
  categories,
  categoryOldSlugs,
  postCategories,
  posts,
  postVersionCategories,
} from "@/lib/db/schema";
import { adminActionClient } from "@/lib/safeAction";
import { deleteCategorySchema } from "@/lib/validation/categories";
import { idSchema } from "@/lib/validation/id";

export const deleteCategory = adminActionClient
  .bindArgsSchemas([idSchema])
  .inputSchema(deleteCategorySchema)
  .action(async ({ parsedInput: { moveToId }, bindArgsParsedInputs: [id] }) => {
    await db.transaction(async (tx) => {
      // No one writes a post until the end, so none is filed under either category meanwhile.
      await tx.execute(sql`lock table ${posts} in exclusive mode`);
      // Locked so a rename at the same moment can't leave its new address behind.
      const found = await tx
        .select({ id: categories.id, slug: categories.slug })
        .from(categories)
        .where(inArray(categories.id, moveToId ? [id, moveToId] : [id]))
        .for("update");
      const deleted = found.find((category) => category.id === id);
      if (!deleted) notFound();

      if (!moveToId) {
        const used = await tx.query.categories.findFirst({
          columns: { id: true },
          where: { id, OR: [{ posts: true }, { versions: true }] },
        });
        if (used) {
          returnValidationErrors(deleteCategorySchema, {
            moveToId: { _errors: ["Elija a qué categoría pasar las notas."] },
          });
        }
        await tx.delete(categories).where(eq(categories.id, id));
        return;
      }

      if (!found.some((category) => category.id !== id)) {
        returnValidationErrors(deleteCategorySchema, {
          moveToId: { _errors: ["Esa categoría ya no existe. Elija otra."] },
        });
      }
      // A post already in the chosen one keeps the row it has.
      await tx
        .insert(postCategories)
        .select(
          tx
            .select({
              postId: postCategories.postId,
              categoryId: sql<number>`${moveToId}::integer`.as("category_id"),
            })
            .from(postCategories)
            .where(eq(postCategories.categoryId, id)),
        )
        .onConflictDoNothing();
      await tx.delete(postCategories).where(eq(postCategories.categoryId, id));
      await tx
        .insert(postVersionCategories)
        .select(
          tx
            .select({
              versionId: postVersionCategories.versionId,
              categoryId: sql<number>`${moveToId}::integer`.as("category_id"),
            })
            .from(postVersionCategories)
            .where(eq(postVersionCategories.categoryId, id)),
        )
        .onConflictDoNothing();
      await tx
        .delete(postVersionCategories)
        .where(eq(postVersionCategories.categoryId, id));

      await tx
        .update(categoryOldSlugs)
        .set({ categoryId: moveToId })
        .where(eq(categoryOldSlugs.categoryId, id));
      await tx.delete(categories).where(eq(categories.id, id));
      await tx
        .insert(categoryOldSlugs)
        .values({ slug: deleted.slug, categoryId: moveToId });
    });

    updateTag("categories");
    if (moveToId) updateTag("posts");
  });
