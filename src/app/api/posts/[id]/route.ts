import { isDeepStrictEqual } from "node:util";

import { and, eq, inArray, isNull, notInArray } from "drizzle-orm";
import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { comparedColumns } from "@/lib/db/comparedColumns";
import { images, postCategories, posts } from "@/lib/db/schema";
import { idSchema } from "@/lib/validation/id";
import type { PostBody } from "@/lib/validation/postBody";
import { autosaveSchema, type SaveAnswer } from "@/lib/validation/posts";

// Not a server action: Next sends those to the page on screen, and this save can outlive its page.
export async function PATCH(
  request: Request,
  { params }: RouteContext<"/api/posts/[id]">,
) {
  const origin = request.headers.get("origin");
  const authContext = await auth.$context;
  if (!origin || !authContext.isTrustedOrigin(origin)) {
    return new Response(null, { status: 403 });
  }

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return new Response(null, { status: 401 });

  const { data: id } = idSchema.safeParse((await params).id);
  if (!id) return new Response(null, { status: 404 });

  const sent: unknown = await request.json().catch(() => null);
  // Asked first because it stops at the first error: a report of every one in a huge text would hold up the server.
  if (!autosaveSchema.validate(sent)) {
    return new Response(null, { status: 400 });
  }
  const values = autosaveSchema.parse(sent);
  // Not a permission: what one person wrote is never saved as another who logged in since.
  if (values.staffId !== Number(session.user.id)) {
    return new Response(null, { status: 401 });
  }
  const { title, summary, cover, caption, body } = values;

  const saving = await db.transaction(async (tx) => {
    const [saved] = await tx
      .select({
        authorId: posts.authorId,
        coverImageId: posts.coverImageId,
        publishedVersionId: posts.publishedVersionId,
      })
      .from(posts)
      .where(and(eq(posts.id, id), isNull(posts.trashedAt)))
      .for("update");
    const isAllowed =
      session.user.role === "admin" ||
      saved?.authorId === Number(session.user.id);
    // One answer for both, so an Invitado can't learn that another writer's post exists.
    if (!saved || !isAllowed) return null;

    // A category deleted since it was picked stands for the one its posts went to, if any.
    const deleted = await tx.query.deletedCategories.findMany({
      columns: { id: true, movedToId: true },
      where: { id: { in: values.categoryIds } },
    });
    const movedTo = new Map(deleted.map((row) => [row.id, row.movedToId]));
    const existing = await tx.query.categories.findMany({
      columns: { id: true },
      where: {
        id: {
          in: values.categoryIds.map(
            (categoryId) => movedTo.get(categoryId) ?? categoryId,
          ),
        },
      },
      orderBy: { id: "asc" },
    });
    const categoryIds = existing.map((category) => category.id);

    // Nor a photo deleted since; the lock keeps the night clean-up from deleting one before it is saved.
    const sentPhotoIds = body.root.children.flatMap((block) =>
      block.type === "photo" && block.image ? [block.image.id] : [],
    );
    if (cover) sentPhotoIds.push(cover.id);
    const photos =
      sentPhotoIds.length === 0
        ? []
        : await tx
            .select({ id: images.id, filename: images.filename })
            .from(images)
            .where(inArray(images.id, sentPhotoIds))
            .orderBy(images.id)
            .for("key share");
    const filenames = new Map(photos.map(({ id, filename }) => [id, filename]));
    const refusedPhotos = new Set<number>();
    const storedBody: PostBody = {
      root: {
        ...body.root,
        children: body.root.children.map((block) => {
          if (block.type !== "photo") return block;
          const { image, ...card } = block;
          const isRefused =
            image !== null && filenames.get(image.id) !== image.filename;
          if (isRefused) refusedPhotos.add(image.id);
          return { ...card, imageId: isRefused ? null : (image?.id ?? null) };
        }),
      },
    };

    const published =
      saved.publishedVersionId &&
      (await tx.query.postVersions.findFirst({
        columns: comparedColumns,
        with: {
          categories: { columns: { id: true }, orderBy: { id: "asc" } },
        },
        where: { id: saved.publishedVersionId },
      }));

    // A cover refused leaves the one the post has, unless that is the one refused.
    const isCoverRefused =
      cover !== null && filenames.get(cover.id) !== cover.filename;
    const keptCover =
      isCoverRefused && saved.coverImageId && saved.coverImageId !== cover.id
        ? await tx.query.images.findFirst({
            columns: { id: true, filename: true, alt: true },
            where: { id: saved.coverImageId },
          })
        : undefined;

    const content = {
      title,
      summary,
      coverImageId: isCoverRefused
        ? (keptCover?.id ?? null)
        : (cover?.id ?? null),
      caption,
      body: storedBody,
    };
    await tx
      .update(posts)
      .set({
        ...content,
        hasChanges:
          !!published &&
          !isDeepStrictEqual(
            {
              ...content,
              categories: categoryIds.map((categoryId) => ({ id: categoryId })),
            },
            published,
          ),
      })
      .where(eq(posts.id, id));

    await tx
      .delete(postCategories)
      .where(
        and(
          eq(postCategories.postId, id),
          notInArray(postCategories.categoryId, categoryIds),
        ),
      );
    if (categoryIds.length > 0) {
      await tx
        .insert(postCategories)
        .values(categoryIds.map((categoryId) => ({ postId: id, categoryId })))
        .onConflictDoNothing();
    }
    const answer: SaveAnswer = {};
    if (refusedPhotos.size > 0) answer.refusedPhotos = [...refusedPhotos];
    if (values.categoryIds.some((sent) => !categoryIds.includes(sent))) {
      answer.categoryIds = categoryIds;
    }
    if (isCoverRefused) answer.cover = keptCover ?? null;
    return answer;
  });

  if (!saving) return new Response(null, { status: 404 });
  return Object.keys(saving).length > 0
    ? Response.json(saving)
    : new Response(null, { status: 204 });
}
