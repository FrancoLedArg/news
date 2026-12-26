"use server";

import { eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { returnServerError } from "next-safe-action";

import { withPhotos } from "@/data/images";
import { db } from "@/lib/db";
import { comparedColumns } from "@/lib/db/comparedColumns";
import { posts, postVersionCategories, postVersions } from "@/lib/db/schema";
import { adminActionClient } from "@/lib/safeAction";
import { idSchema } from "@/lib/validation/id";
import { missingToPublish, publishParts } from "@/lib/validation/posts";
import { slugify } from "@/utils/slugify";

// Publicar and Publicar cambios: both freeze what is stored in a new version.
export const publishPost = adminActionClient
  .bindArgsSchemas([idSchema])
  .action(async ({ bindArgsParsedInputs: [id], ctx }) => {
    await db.transaction(async (tx) => {
      // A save or another Publicar waits, so none lands between what is read and what is written.
      await tx
        .select({ id: posts.id })
        .from(posts)
        .where(eq(posts.id, id))
        .for("update");
      const post = await tx.query.posts.findFirst({
        columns: {
          ...comparedColumns,
          slug: true,
          publishedVersionId: true,
          firstPublishedAt: true,
          hasChanges: true,
        },
        with: {
          categories: { columns: { id: true }, orderBy: { id: "asc" } },
          cover: { columns: { id: true, filename: true, alt: true } },
        },
        where: { id, trashedAt: { isNull: true } },
      });
      if (!post) returnServerError("La nota ya no existe.");

      const { title, summary, coverImageId, caption, body } = post;
      const categoryIds = post.categories.map((category) => category.id);
      const missing = missingToPublish({
        title,
        summary,
        cover: post.cover,
        body: await withPhotos(tx, body),
        categoryIds,
      });
      if (missing.length > 0) {
        const names = missing.map((part) => publishParts[part]).join(", ");
        returnServerError(`No se puede publicar. Falta: ${names}.`);
      }

      // A second click, or another tab, asks for what is already done.
      if (post.publishedVersionId && !post.hasChanges) return;

      const [version] = await tx
        .insert(postVersions)
        .values({
          postId: id,
          title,
          summary,
          coverImageId,
          caption,
          body,
          createdById: Number(ctx.auth.user.id),
        })
        .returning({ id: postVersions.id });
      if (!version) throw new Error("The new version was not saved.");
      await tx.insert(postVersionCategories).values(
        categoryIds.map((categoryId) => ({
          versionId: version.id,
          categoryId,
        })),
      );

      let slug = post.slug;
      if (!slug) {
        const address = slugify(title);
        const similar = await tx.query.posts.findMany({
          columns: { slug: true },
          where: { slug: { like: `${address}%` } },
        });
        const taken = new Set(similar.map((other) => other.slug));
        slug = address;
        for (let number = 2; taken.has(slug); number++) {
          slug = `${address}-${number}`;
        }
      }

      await tx
        .update(posts)
        .set({
          publishedVersionId: version.id,
          slug,
          firstPublishedAt: post.firstPublishedAt ?? new Date(),
          hasChanges: false,
        })
        .where(eq(posts.id, id));
    });

    updateTag("posts");
    updateTag("categories");
  });
