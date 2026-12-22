import { eq } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  postCategories,
  posts,
  postVersionCategories,
  postVersions,
} from "@/lib/db/schema";
import { slugify } from "@/utils/slugify";

// A post as staff would leave it: a draft, published, or published with unpublished changes.
// Better Auth gives a staff member's numeric ID as a string, as its docs on numeric IDs say.
export async function savePost({
  authorId: staffId,
  title = "",
  summary = "",
  body,
  categoryIds = [],
  state = "draft",
  firstPublishedAt = new Date(),
  createdAt,
  updatedAt,
  trashedAt,
}: {
  authorId: number | string;
  title?: string;
  summary?: string;
  body?: string;
  categoryIds?: number[];
  state?: "draft" | "published" | "changes";
  firstPublishedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
  trashedAt?: Date;
}) {
  const authorId = Number(staffId);
  return db.transaction(async (tx) => {
    const [post] = await tx
      .insert(posts)
      .values({
        authorId,
        title,
        summary,
        body,
        trashedAt,
        createdAt,
        updatedAt,
      })
      .returning();
    if (categoryIds.length > 0) {
      await tx
        .insert(postCategories)
        .values(
          categoryIds.map((categoryId) => ({ postId: post!.id, categoryId })),
        );
    }
    if (state === "draft") return post!;

    const [version] = await tx
      .insert(postVersions)
      .values({
        postId: post!.id,
        title,
        summary,
        body,
        createdById: authorId,
      })
      .returning({ id: postVersions.id });
    if (categoryIds.length > 0) {
      await tx.insert(postVersionCategories).values(
        categoryIds.map((categoryId) => ({
          versionId: version!.id,
          categoryId,
        })),
      );
    }
    const [published] = await tx
      .update(posts)
      .set({
        publishedVersionId: version!.id,
        slug: `${slugify(title)}-${post!.id}`,
        firstPublishedAt,
        hasChanges: state === "changes",
        updatedAt: updatedAt ?? post!.updatedAt,
      })
      .where(eq(posts.id, post!.id))
      .returning();
    return published!;
  });
}
