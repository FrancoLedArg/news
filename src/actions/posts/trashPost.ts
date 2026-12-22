"use server";

import { and, eq, isNull } from "drizzle-orm";
import { updateTag } from "next/cache";
import { returnServerError } from "next-safe-action";

import { db } from "@/lib/db";
import { posts } from "@/lib/db/schema";
import { authActionClient } from "@/lib/safeAction";
import { postIdSchema } from "@/lib/validation/posts";

export const trashPost = authActionClient
  .bindArgsSchemas([postIdSchema])
  .action(async ({ bindArgsParsedInputs: [id], ctx }) => {
    const { user } = ctx.auth;
    const isAdmin = user.role === "admin";

    const wasPublished = await db.transaction(async (tx) => {
      const [post] = await tx
        .select({
          authorId: posts.authorId,
          publishedVersionId: posts.publishedVersionId,
        })
        .from(posts)
        .where(and(eq(posts.id, id), isNull(posts.trashedAt)))
        .for("update");
      // One answer for both, so an Invitado can't learn that another writer's post exists.
      if (!post || (!isAdmin && post.authorId !== Number(user.id))) {
        returnServerError("La nota ya no existe.");
      }
      if (!isAdmin && post.publishedVersionId) {
        returnServerError(
          "Solo un Administrador puede eliminar una nota publicada.",
        );
      }

      await tx
        .update(posts)
        .set({ trashedAt: new Date() })
        .where(eq(posts.id, id));
      return post.publishedVersionId !== null;
    });

    updateTag("posts");
    if (wasPublished) updateTag("categories");
  });
