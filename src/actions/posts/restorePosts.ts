"use server";

import { and, inArray, isNotNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { returnServerError } from "next-safe-action";

import { db } from "@/lib/db";
import { posts } from "@/lib/db/schema";
import { trashableBy } from "@/lib/db/trashableBy";
import { authActionClient } from "@/lib/safeAction";
import { postIdsSchema } from "@/lib/validation/posts";

export const restorePosts = authActionClient
  .inputSchema(postIdsSchema)
  .action(async ({ parsedInput: ids, ctx }) => {
    const restored = await db
      .update(posts)
      .set({ trashedAt: null, publishedVersionId: null, hasChanges: false })
      .where(
        and(
          inArray(posts.id, ids),
          isNotNull(posts.trashedAt),
          trashableBy(ctx.auth.user),
        ),
      )
      .returning({ id: posts.id });
    // Also before a refusal: the posts on screen are no longer the ones there.
    refresh();
    if (restored.length === 0) {
      returnServerError("Lo seleccionado ya no está en la Papelera.");
    }

    return { count: restored.length };
  });
