"use server";

import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { updateTag } from "next/cache";
import { returnServerError } from "next-safe-action";

import { db } from "@/lib/db";
import { posts } from "@/lib/db/schema";
import { authActionClient } from "@/lib/safeAction";
import { postIdsSchema } from "@/lib/validation/posts";

export const restorePosts = authActionClient
  .inputSchema(postIdsSchema)
  .action(async ({ parsedInput: ids, ctx }) => {
    const { user } = ctx.auth;

    const restored = await db
      .update(posts)
      .set({ trashedAt: null, publishedVersionId: null, hasChanges: false })
      .where(
        and(
          inArray(posts.id, ids),
          isNotNull(posts.trashedAt),
          user.role === "admin"
            ? undefined
            : eq(posts.authorId, Number(user.id)),
        ),
      )
      .returning({ id: posts.id });
    if (restored.length === 0) {
      returnServerError("Lo seleccionado ya no está en la Papelera.");
    }

    updateTag("posts");
    return { count: restored.length };
  });
