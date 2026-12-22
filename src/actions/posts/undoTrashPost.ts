"use server";

import { and, eq, isNotNull } from "drizzle-orm";
import { updateTag } from "next/cache";
import { returnServerError } from "next-safe-action";

import { db } from "@/lib/db";
import { posts } from "@/lib/db/schema";
import { authActionClient } from "@/lib/safeAction";
import { postIdSchema } from "@/lib/validation/posts";

// Deshacer: a published post is on the site again. Restaurar always makes a draft.
export const undoTrashPost = authActionClient
  .bindArgsSchemas([postIdSchema])
  .action(async ({ bindArgsParsedInputs: [id], ctx }) => {
    const { user } = ctx.auth;
    const isAdmin = user.role === "admin";

    const isPublished = await db.transaction(async (tx) => {
      const [post] = await tx
        .select({
          authorId: posts.authorId,
          publishedVersionId: posts.publishedVersionId,
        })
        .from(posts)
        .where(and(eq(posts.id, id), isNotNull(posts.trashedAt)))
        .for("update");
      // One answer for both, so an Invitado can't learn that another writer's post exists.
      if (!post || (!isAdmin && post.authorId !== Number(user.id))) {
        returnServerError("Lo seleccionado ya no está en la Papelera.");
      }
      // It would be back on the site, which only an Administrador decides.
      if (!isAdmin && post.publishedVersionId) {
        returnServerError(
          "Solo un Administrador puede volver a publicar una nota.",
        );
      }

      await tx.update(posts).set({ trashedAt: null }).where(eq(posts.id, id));
      return post.publishedVersionId !== null;
    });

    updateTag("posts");
    if (isPublished) updateTag("categories");
  });
