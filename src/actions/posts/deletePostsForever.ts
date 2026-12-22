"use server";

import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { updateTag } from "next/cache";
import { returnServerError } from "next-safe-action";

import { db } from "@/lib/db";
import { posts } from "@/lib/db/schema";
import { authActionClient } from "@/lib/safeAction";
import { postIdsSchema } from "@/lib/validation/posts";

export const deletePostsForever = authActionClient
  .inputSchema(postIdsSchema)
  .action(async ({ parsedInput: ids, ctx }) => {
    const { user } = ctx.auth;

    // The rules are in the delete itself, so a post restored at the same moment is never deleted.
    const deleted = await db
      .delete(posts)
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
    if (deleted.length === 0) {
      returnServerError("Lo seleccionado ya no está en la Papelera.");
    }

    updateTag("posts");
    return { count: deleted.length };
  });
