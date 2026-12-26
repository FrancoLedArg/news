import { rm } from "node:fs/promises";
import path from "node:path";
import { and, eq, lt, notExists, sql } from "drizzle-orm";
import { unionAll } from "drizzle-orm/pg-core";

import { db } from "@/lib/db";
import { images, posts, postVersions } from "@/lib/db/schema";
import { mediaDir } from "@/utils/mediaDir";

// The path starts at $.root, so a text stored as a JSON string, or with no root, is an error.
const photosIn = (body: typeof posts.body | typeof postVersions.body) =>
  sql<number>`jsonb_path_query(${body}, 'strict $.root.**.imageId ? (@ != null)')::int`.as(
    "id",
  );

// Every place that can hold an image. A new one joins here, or its images are deleted at night.
const usedImages = unionAll(
  db.select({ id: posts.coverImageId }).from(posts),
  db.select({ id: postVersions.coverImageId }).from(postVersions),
  db.select({ id: photosIn(posts.body) }).from(posts),
  db.select({ id: photosIn(postVersions.body) }).from(postVersions),
).as("used");

export async function deleteUnusedImages() {
  const dayAgo = new Date(Date.now() - 86_400_000);
  const deleted = await db.transaction(async (tx) => {
    await tx
      .select({ id: images.id })
      .from(images)
      .where(lt(images.createdAt, dayAgo))
      .orderBy(images.id)
      .for("update");
    // A statement of its own after the lock, so it sees the saves the lock waited for.
    return tx
      .delete(images)
      .where(
        and(
          lt(images.createdAt, dayAgo),
          notExists(
            db.select().from(usedImages).where(eq(usedImages.id, images.id)),
          ),
        ),
      )
      .returning({ filename: images.filename });
  });
  // Files after the commit: a crash between them leaves a stray file, never a post without its photo.
  for (const { filename } of deleted) {
    await rm(path.join(mediaDir, filename), { force: true });
  }
  return deleted.length;
}
