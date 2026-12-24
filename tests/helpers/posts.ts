import { eq } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  postCategories,
  posts,
  postVersionCategories,
  postVersions,
} from "@/lib/db/schema";
import { emptyBody, type PostBody } from "@/lib/validation/postBody";
import { slugify } from "@/utils/slugify";

// A text as the editor writes it, one paragraph for each string.
export function textBody(...paragraphs: string[]): PostBody {
  return {
    root: {
      type: "root",
      children: paragraphs.map((text) => ({
        type: "paragraph",
        children: [{ type: "text", text, format: 0 }],
      })),
    },
  };
}

// A text of one Foto card, as the database holds it.
export function photoBody(imageId: number | null, caption = ""): PostBody {
  return {
    root: { type: "root", children: [{ type: "photo", imageId, caption }] },
  };
}

// A post as staff would leave it: a draft, published, or published with unpublished changes,
// whose published version holds the same except what `published` says.
// Better Auth gives a staff member's numeric ID as a string, as its docs on numeric IDs say.
export async function savePost({
  authorId: staffId,
  title = "",
  summary = "",
  body = emptyBody,
  coverImageId,
  caption = "",
  categoryIds = [],
  state = "draft",
  published = {},
  slug,
  firstPublishedAt = new Date(),
  createdAt,
  updatedAt,
  trashedAt,
}: {
  authorId: number | string;
  title?: string;
  summary?: string;
  body?: PostBody;
  coverImageId?: number;
  caption?: string;
  categoryIds?: number[];
  state?: "draft" | "published" | "changes";
  published?: {
    title?: string;
    summary?: string;
    body?: PostBody;
    coverImageId?: number | null;
    caption?: string;
    categoryIds?: number[];
  };
  slug?: string;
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
        coverImageId,
        caption,
        slug,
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

    const { categoryIds: publishedCategoryIds = categoryIds, ...content } =
      published;
    const [version] = await tx
      .insert(postVersions)
      .values({
        postId: post!.id,
        title,
        summary,
        body,
        coverImageId,
        caption,
        ...content,
        createdById: authorId,
      })
      .returning({ id: postVersions.id });
    if (publishedCategoryIds.length > 0) {
      await tx.insert(postVersionCategories).values(
        publishedCategoryIds.map((categoryId) => ({
          versionId: version!.id,
          categoryId,
        })),
      );
    }
    const [updated] = await tx
      .update(posts)
      .set({
        publishedVersionId: version!.id,
        slug: slug ?? `${slugify(title)}-${post!.id}`,
        firstPublishedAt,
        hasChanges: state === "changes",
        updatedAt: updatedAt ?? post!.updatedAt,
      })
      .where(eq(posts.id, post!.id))
      .returning();
    return updated!;
  });
}

// A post as the database holds it, with its categories' and every version's IDs and contents.
export async function readPost(id: number) {
  const categories = {
    columns: { id: true },
    orderBy: { id: "asc" },
  } as const;
  const post = await db.query.posts.findFirst({
    where: { id },
    with: {
      categories,
      versions: { with: { categories }, orderBy: { id: "asc" } },
    },
  });
  const ids = (rows: { id: number }[]) => rows.map((row) => row.id);
  return {
    ...post!,
    categoryIds: ids(post!.categories),
    versions: post!.versions.map((version) => ({
      ...version,
      categoryIds: ids(version.categories),
    })),
  };
}
