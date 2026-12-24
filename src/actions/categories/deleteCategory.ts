"use server";

import { isDeepStrictEqual } from "node:util";

import { and, eq, inArray, sql } from "drizzle-orm";
import { updateTag } from "next/cache";
import { notFound } from "next/navigation";
import { returnValidationErrors } from "next-safe-action";

import { db } from "@/lib/db";
import { comparedColumns } from "@/lib/db/comparedColumns";
import {
  categories,
  categoryOldSlugs,
  deletedCategories,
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
      // No one writes a post until the end, so none is filed under either category meanwhile. Saves wait, but deleting one is rare.
      await tx.execute(sql`lock table ${posts} in exclusive mode`);
      // Locked so a rename at the same moment can't leave its new address behind.
      const found = await tx
        .select({ id: categories.id, slug: categories.slug })
        .from(categories)
        .where(inArray(categories.id, moveToId ? [id, moveToId] : [id]))
        .for("update");
      const deleted = found.find((category) => category.id === id);
      if (!deleted) notFound();

      const using = await tx.query.posts.findMany({
        columns: { id: true },
        where: {
          OR: [{ categories: { id } }, { versions: { categories: { id } } }],
        },
      });
      if (!moveToId) {
        if (using.length > 0) {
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
                .where(eq(postCategories.categoryId, moveToId)),
            ),
          ),
        );
      await tx
        .update(postCategories)
        .set({ categoryId: moveToId })
        .where(eq(postCategories.categoryId, id));
      await tx
        .delete(postVersionCategories)
        .where(
          and(
            eq(postVersionCategories.categoryId, id),
            inArray(
              postVersionCategories.versionId,
              tx
                .select({ id: postVersionCategories.versionId })
                .from(postVersionCategories)
                .where(eq(postVersionCategories.categoryId, moveToId)),
            ),
          ),
        );
      await tx
        .update(postVersionCategories)
        .set({ categoryId: moveToId })
        .where(eq(postVersionCategories.categoryId, id));

      // Where only the categories differed, the published version may now be the same.
      const byId = {
        columns: { id: true },
        orderBy: { id: "asc" },
      } as const;
      const changed = await tx.query.posts.findMany({
        columns: { id: true, ...comparedColumns },
        with: {
          categories: byId,
          publishedVersion: {
            columns: comparedColumns,
            with: { categories: byId },
          },
        },
        where: { id: { in: using.map((post) => post.id) }, hasChanges: true },
      });
      const same = changed.flatMap(
        ({ id: postId, publishedVersion, ...working }) =>
          isDeepStrictEqual(working, publishedVersion) ? [postId] : [],
      );
      await tx
        .update(posts)
        // Nobody edited them, so their last change keeps its date.
        .set({ hasChanges: false, updatedAt: sql`${posts.updatedAt}` })
        .where(inArray(posts.id, same));

      await tx
        .update(categoryOldSlugs)
        .set({ categoryId: moveToId })
        .where(eq(categoryOldSlugs.categoryId, id));
      // Before the delete, which would take those that led to it.
      await tx
        .update(deletedCategories)
        .set({ movedToId: moveToId })
        .where(eq(deletedCategories.movedToId, id));
      await tx.insert(deletedCategories).values({ id, movedToId: moveToId });
      await tx.delete(categories).where(eq(categories.id, id));
      await tx
        .insert(categoryOldSlugs)
        .values({ slug: deleted.slug, categoryId: moveToId });
    });

    updateTag("categories");
    if (moveToId) updateTag("posts");
  });
