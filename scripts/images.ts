import { readdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { and, eq, lt, notExists, sql } from "drizzle-orm";
import { unionAll } from "drizzle-orm/pg-core";

import { db } from "@/lib/db";
import { images, posts, postVersions } from "@/lib/db/schema";
import { imageSchema } from "@/lib/validation/images";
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

export async function deleteUnusedImages(): Promise<{
  images: number;
  files: number;
}> {
  const dayAgo = new Date(Date.now() - 86_400_000);
  const entries = await readdir(mediaDir, { withFileTypes: true });
  const photoFiles = entries
    .filter(
      (entry) =>
        entry.isFile() &&
        imageSchema.shape.filename.safeParse(entry.name).success,
    )
    .map((entry) => entry.name);
  const rows = await db.query.images.findMany({ columns: { filename: true } });
  const filenames = new Set(rows.map((row) => row.filename));
  // Another copy's or an empty database, another folder or a disk not mounted: deleting would be wrong.
  if (
    (photoFiles.length > 0 || filenames.size > 0) &&
    !photoFiles.some((name) => filenames.has(name))
  ) {
    throw new Error(
      `No image of the database has its file in ${mediaDir}: check DATABASE_URL and MEDIA_DIR. Nothing was deleted.`,
    );
  }
  let strays = 0;
  for (const name of photoFiles) {
    if (filenames.has(name)) continue;
    if ((await stat(path.join(mediaDir, name))).mtime < dayAgo) strays++;
  }
  // A folder shared with another database, or an old copy of this one: those photos may be in use.
  if (strays > photoFiles.filter((name) => filenames.has(name)).length) {
    throw new Error(
      `${mediaDir} has ${strays} old photos the database does not know, more than the ones it does: check DATABASE_URL and MEDIA_DIR. Nothing was deleted.`,
    );
  }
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
  for (const { filename } of deleted) {
    filenames.delete(filename);
  }
  let files = 0;
  for (const name of photoFiles) {
    if (filenames.has(name)) continue;
    const file = path.join(mediaDir, name);
    if ((await stat(file)).mtime < dayAgo) {
      await rm(file);
      files++;
    }
  }
  return { images: deleted.length, files };
}
