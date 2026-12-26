"use server";

import { and, eq, isNotNull } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";
import { returnServerError } from "next-safe-action";

import { db } from "@/lib/db";
import { posts } from "@/lib/db/schema";
import { trashableBy } from "@/lib/db/trashableBy";
import { authActionClient } from "@/lib/safeAction";
import { idSchema } from "@/lib/validation/id";

// Deshacer: a published post is on the site again. Restaurar always makes a draft.
export const undoTrashPost = authActionClient
  .bindArgsSchemas([idSchema])
  .action(async ({ bindArgsParsedInputs: [id], ctx }) => {
    const [recovered] = await db
      .update(posts)
      .set({ trashedAt: null })
      .where(
        and(
          eq(posts.id, id),
          isNotNull(posts.trashedAt),
          trashableBy(ctx.auth.user),
        ),
      )
      .returning({ publishedVersionId: posts.publishedVersionId });
    if (!recovered) {
      returnServerError("Lo seleccionado ya no está en la Papelera.");
    }

    if (recovered.publishedVersionId) {
      updateTag("posts");
      updateTag("categories");
    } else refresh();
  });
