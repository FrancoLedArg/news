"use server";

import { db } from "@/lib/db";
import { posts } from "@/lib/db/schema";
import { authActionClient } from "@/lib/safeAction";

export const createPost = authActionClient.action(async ({ ctx }) => {
  const [created] = await db
    .insert(posts)
    .values({ authorId: Number(ctx.auth.user.id) })
    .returning({ id: posts.id });

  if (!created) throw new Error("The new post was not saved.");

  return { id: created.id };
});
