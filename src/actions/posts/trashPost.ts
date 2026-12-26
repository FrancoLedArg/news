"use server";

import { and, eq, isNull } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";
import { returnServerError } from "next-safe-action";

import { db } from "@/lib/db";
import { posts } from "@/lib/db/schema";
import { trashableBy } from "@/lib/db/trashableBy";
import { authActionClient } from "@/lib/safeAction";
import { idSchema } from "@/lib/validation/id";

export const trashPost = authActionClient
  .bindArgsSchemas([idSchema])
  .action(async ({ bindArgsParsedInputs: [id], ctx }) => {
    const { user } = ctx.auth;

    const [trashed] = await db
      .update(posts)
      .set({ trashedAt: new Date() })
      .where(and(eq(posts.id, id), isNull(posts.trashedAt), trashableBy(user)))
      .returning({ publishedVersionId: posts.publishedVersionId });
    if (!trashed) {
      // One answer for every reason, so an Invitado can't learn that another writer's post exists.
      returnServerError(
        user.role === "admin"
          ? "La nota ya no existe."
          : "La nota ya no existe o ya está publicada.",
      );
    }

    if (trashed.publishedVersionId) {
      updateTag("posts");
      updateTag("categories");
    } else refresh();
  });
