"use server";

import { and, eq, isNull } from "drizzle-orm";
import { updateTag } from "next/cache";
import { returnServerError } from "next-safe-action";

import { db } from "@/lib/db";
import { posts } from "@/lib/db/schema";
import { adminActionClient } from "@/lib/safeAction";
import { idSchema } from "@/lib/validation/id";

export const unpublishPost = adminActionClient
  .bindArgsSchemas([idSchema])
  .action(async ({ bindArgsParsedInputs: [id] }) => {
    const [unpublished] = await db
      .update(posts)
      .set({ publishedVersionId: null, hasChanges: false })
      .where(and(eq(posts.id, id), isNull(posts.trashedAt)))
      .returning({ id: posts.id });
    if (!unpublished) returnServerError("La nota ya no existe.");

    updateTag("posts");
    updateTag("categories");
  });
