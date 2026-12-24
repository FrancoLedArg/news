"use server";

import { and, eq, isNull, notInArray } from "drizzle-orm";
import { updateTag } from "next/cache";
import { returnServerError } from "next-safe-action";

import { withPhotos } from "@/data/images";
import { db } from "@/lib/db";
import { postCategories, posts } from "@/lib/db/schema";
import { adminActionClient } from "@/lib/safeAction";
import { idSchema } from "@/lib/validation/id";

export const discardChanges = adminActionClient
  .bindArgsSchemas([idSchema])
  .action(async ({ bindArgsParsedInputs: [id] }) => {
    const values = await db.transaction(async (tx) => {
      const [post] = await tx
        .select({ publishedVersionId: posts.publishedVersionId })
        .from(posts)
        .where(and(eq(posts.id, id), isNull(posts.trashedAt)))
        .for("update");
      if (!post) returnServerError("La nota ya no existe.");

      const published =
        post.publishedVersionId &&
        (await tx.query.postVersions.findFirst({
          columns: { title: true, summary: true, caption: true, body: true },
          with: {
            categories: { columns: { id: true }, orderBy: { id: "asc" } },
            cover: { columns: { id: true, filename: true, alt: true } },
          },
          where: { id: post.publishedVersionId },
        }));
      if (!published) returnServerError("La nota no está publicada.");

      const { categories, cover, ...content } = published;
      const categoryIds = categories.map((category) => category.id);
      await tx
        .update(posts)
        .set({ ...content, coverImageId: cover?.id ?? null, hasChanges: false })
        .where(eq(posts.id, id));
      // Only what differs: deleting a row to insert it again can deadlock with its category being deleted.
      await tx
        .delete(postCategories)
        .where(
          and(
            eq(postCategories.postId, id),
            notInArray(postCategories.categoryId, categoryIds),
          ),
        );
      await tx
        .insert(postCategories)
        .values(categoryIds.map((categoryId) => ({ postId: id, categoryId })))
        .onConflictDoNothing();

      return {
        ...content,
        body: await withPhotos(tx, content.body),
        cover,
        categoryIds,
      };
    });

    updateTag("posts");
    // The form was filled once, so it takes the published text from here.
    return values;
  });
