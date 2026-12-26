import { isDeepStrictEqual } from "node:util";

import { and, eq, inArray, isNull, notInArray } from "drizzle-orm";

import { withPhotos } from "@/data/images";
import { getRouteSession } from "@/lib/auth/getRouteSession";
import { db } from "@/lib/db";
import { comparedColumns } from "@/lib/db/comparedColumns";
import { images, postCategories, posts } from "@/lib/db/schema";
import { idSchema } from "@/lib/validation/id";
import type { PostBody } from "@/lib/validation/postBody";
import { autosaveSchema, type SaveAnswer } from "@/lib/validation/posts";

export async function PATCH(
  request: Request,
  { params }: RouteContext<"/api/posts/[id]">,
) {
  const session = await getRouteSession(request);
  if (session instanceof Response) return session;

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

    const byId = {
      columns: { id: true },
      orderBy: { id: "asc" },
    } as const;
    const sent = await tx.query.categories.findMany({
      ...byId,
      where: { id: { in: values.categoryIds } },
    });
    // One is gone: the post keeps those it has, which a deletion may have moved.
    const kept =
      sent.length === new Set(values.categoryIds).size
        ? sent
        : await tx.query.categories.findMany({
            ...byId,
            where: { posts: { id } },
          });
    const categoryIds = kept.map((category) => category.id);

    // Nor a photo deleted since; the lock keeps the night clean-up from deleting one before it is saved.
    const sentPhotoIds = body.root.children.flatMap((block) =>
      block.type === "photo" && block.image ? [block.image.id] : [],
    );
    if (cover) sentPhotoIds.push(cover.id);
    const photos = await tx
      .select({ id: images.id, filename: images.filename })
      .from(images)
      .where(inArray(images.id, sentPhotoIds))
      .orderBy(images.id)
      .for("key share");
    const filenames = new Map(photos.map(({ id, filename }) => [id, filename]));
    let isPhotoRefused = false;
    const storedBody: PostBody = {
      root: {
        ...body.root,
        children: body.root.children.map((block) => {
          if (block.type !== "photo") return block;
          const { image, ...card } = block;
          const isRefused =
            image !== null && filenames.get(image.id) !== image.filename;
          if (isRefused) isPhotoRefused = true;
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

    // One refused leaves the cover the post has.
    const isCoverRefused =
      cover !== null && filenames.get(cover.id) !== cover.filename;
    const content = {
      title,
      summary,
      coverImageId: isCoverRefused ? saved.coverImageId : (cover?.id ?? null),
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
    if (isPhotoRefused) answer.body = await withPhotos(tx, storedBody);
    if (values.categoryIds.some((sent) => !categoryIds.includes(sent))) {
      answer.categoryIds = categoryIds;
    }
    if (isCoverRefused) {
      const stored = await tx.query.posts.findFirst({
        columns: { id: true },
        with: { cover: { columns: { id: true, filename: true, alt: true } } },
        where: { id },
      });
      answer.cover = stored?.cover ?? null;
    }
    return answer;
  });

  if (!saving) return new Response(null, { status: 404 });
  return Object.keys(saving).length > 0
    ? Response.json(saving)
    : new Response(null, { status: 204 });
}
