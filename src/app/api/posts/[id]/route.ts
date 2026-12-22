import { isDeepStrictEqual } from "node:util";

import { and, eq, isNull, notInArray } from "drizzle-orm";
import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { images, postCategories, posts } from "@/lib/db/schema";
import { autosaveSchema, postIdSchema } from "@/lib/validation/posts";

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

  const { data: id } = postIdSchema.safeParse((await params).id);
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
  const { title, summary, caption, body } = values;

  const isSaved = await db.transaction(async (tx) => {
    const [saved] = await tx
      .select({
        authorId: posts.authorId,
        publishedVersionId: posts.publishedVersionId,
      })
      .from(posts)
      .where(and(eq(posts.id, id), isNull(posts.trashedAt)))
      .for("update");
    const isAllowed =
      session.user.role === "admin" ||
      saved?.authorId === Number(session.user.id);
    // One answer for both, so an Invitado can't learn that another writer's post exists.
    if (!saved || !isAllowed) return false;

    // A category deleted since it was picked must not stop the text from being saved.
    const picked = await tx.query.categories.findMany({
      columns: { id: true },
      where: { id: { in: values.categoryIds } },
      orderBy: { id: "asc" },
    });
    const categoryIds = picked.map((category) => category.id);

    // Nor a photo deleted since; the lock keeps the night clean-up from deleting it before it is saved.
    const [cover] = values.cover
      ? await tx
          .select({ id: images.id })
          .from(images)
          .where(
            and(
              eq(images.id, values.cover.id),
              eq(images.filename, values.cover.filename),
            ),
          )
          .for("key share")
      : [];

    const published =
      saved.publishedVersionId &&
      (await tx.query.postVersions.findFirst({
        columns: {
          title: true,
          summary: true,
          coverImageId: true,
          caption: true,
          body: true,
        },
        with: {
          categories: { columns: { id: true }, orderBy: { id: "asc" } },
        },
        where: { id: saved.publishedVersionId },
      }));

    const content = {
      title,
      summary,
      coverImageId: cover?.id ?? null,
      caption,
      body,
    };
    await tx
      .update(posts)
      .set({
        ...content,
        hasChanges:
          !!published &&
          !isDeepStrictEqual({ ...content, categories: picked }, published),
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
    return true;
  });

  return new Response(null, { status: isSaved ? 204 : 404 });
}
