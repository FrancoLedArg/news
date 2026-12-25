import { eq, sql } from "drizzle-orm";
import { updateTag } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import {
  categories,
  categoryOldSlugs,
  deletedCategories,
  postCategories,
  posts,
  postVersionCategories,
  postVersions,
} from "@/lib/db/schema";
import { emptyBody } from "@/lib/validation/postBody";

import { saveCategory, savedOldSlugs } from "../../../tests/helpers/categories";
import { logInToRequest } from "../../../tests/helpers/nextRequest";
import { readPost, savePost } from "../../../tests/helpers/posts";

import { deleteCategory } from "./deleteCategory";

vi.mock("next/headers", () => import("../../../tests/helpers/nextRequest"));
vi.mock("next/cache", () => ({ updateTag: vi.fn() }));

let adminId: string;

beforeEach(async () => {
  await db.delete(posts);
  await db.delete(categories);
  await db.delete(user);
  ({ id: adminId } = await logInToRequest("admin@botica.test", "admin"));
  vi.mocked(updateTag).mockClear();
});

function savedSlugs() {
  return db.query.categories.findMany({
    columns: { slug: true },
    orderBy: { slug: "asc" },
  });
}

// Until the delete is stopped by a lock the other transaction holds.
async function waitForDelete() {
  await vi.waitFor(async () => {
    const { rows } = await db.execute<{ pid: number }>(
      sql`select pid from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`,
    );
    expect(rows).toHaveLength(1);
  });
}

describe("deleteCategory", () => {
  it("deletes the category with its old addresses, keeps the others and refreshes the categories", async () => {
    const { id } = await saveCategory({ name: "Interior", slug: "interior" });
    const other = await saveCategory({ name: "Turismo", slug: "turismo" });
    await db.insert(categoryOldSlugs).values([
      { slug: "campo", categoryId: id },
      { slug: "viajes", categoryId: other.id },
    ]);

    const result = await deleteCategory(id, { moveToId: null });

    expect(result).toEqual({});
    expect(await savedSlugs()).toEqual([{ slug: "turismo" }]);
    expect(await savedOldSlugs()).toEqual([
      { slug: "viajes", categoryId: other.id },
    ]);
    expect(vi.mocked(updateTag).mock.calls).toEqual([["categories"]]);
  });

  const whereTheyWent = () =>
    db.query.deletedCategories.findMany({
      columns: { id: true, movedToId: true },
      orderBy: { id: "asc" },
    });

  it("remembers where the posts of each one went, also after a second deletion", async () => {
    const futbol = await saveCategory({ name: "Fútbol", slug: "futbol" });
    const deportes = await saveCategory({ name: "Deportes", slug: "deportes" });
    const interior = await saveCategory({ name: "Interior", slug: "interior" });

    await deleteCategory(futbol.id, { moveToId: deportes.id });
    await deleteCategory(deportes.id, { moveToId: interior.id });

    expect(await whereTheyWent()).toEqual([
      { id: futbol.id, movedToId: interior.id },
      { id: deportes.id, movedToId: interior.id },
    ]);
  });

  it("forgets where they went once that one is deleted without passing, and remembers nothing of it", async () => {
    const futbol = await saveCategory({ name: "Fútbol", slug: "futbol" });
    const deportes = await saveCategory({ name: "Deportes", slug: "deportes" });
    await deleteCategory(futbol.id, { moveToId: deportes.id });
    expect(await db.$count(deletedCategories)).toBe(1);

    await deleteCategory(deportes.id, { moveToId: null });

    expect(await whereTheyWent()).toEqual([]);
  });

  it("answers not found for a category that no longer exists", async () => {
    const { id } = await saveCategory({ name: "Turismo", slug: "turismo" });
    await db.delete(categories);
    await saveCategory({ name: "Interior", slug: "interior" });

    await expect(deleteCategory(id, { moveToId: null })).rejects.toMatchObject({
      digest: "NEXT_HTTP_ERROR_FALLBACK;404",
    });
    expect(await savedSlugs()).toEqual([{ slug: "interior" }]);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("refuses an Invitado and changes nothing", async () => {
    const { id } = await saveCategory({ name: "Interior", slug: "interior" });
    await db.insert(categoryOldSlugs).values({ slug: "campo", categoryId: id });
    await logInToRequest("invitado@botica.test", "guest");

    const result = await deleteCategory(id, { moveToId: null });

    expect(result).toEqual({ serverError: "No tiene permiso" });
    expect(await savedSlugs()).toEqual([{ slug: "interior" }]);
    expect(await savedOldSlugs()).toEqual([{ slug: "campo", categoryId: id }]);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("passes its posts to another category in every place that uses it, without duplicates", async () => {
    const futbol = await saveCategory({ name: "Fútbol", slug: "futbol" });
    const deportes = await saveCategory({ name: "Deportes", slug: "deportes" });
    const cultura = await saveCategory({ name: "Cultura", slug: "cultura" });
    const authorId = adminId;
    const draft = await savePost({
      authorId,
      categoryIds: [cultura.id, futbol.id],
    });
    const inBoth = await savePost({
      authorId,
      title: "En las dos",
      categoryIds: [futbol.id, deportes.id],
      state: "published",
    });
    const onlyVersion = await savePost({
      authorId,
      title: "Solo en su versión",
      categoryIds: [cultura.id],
      state: "changes",
      published: { categoryIds: [futbol.id] },
    });
    const trashed = await savePost({
      authorId,
      categoryIds: [futbol.id],
      trashedAt: new Date(),
    });
    const other = await savePost({ authorId, categoryIds: [cultura.id] });

    const result = await deleteCategory(futbol.id, { moveToId: deportes.id });

    expect(result).toEqual({});
    expect(await savedSlugs()).toEqual([
      { slug: "cultura" },
      { slug: "deportes" },
    ]);
    expect(await readPost(draft.id)).toMatchObject({
      categoryIds: [deportes.id, cultura.id],
    });
    expect(await readPost(inBoth.id)).toMatchObject({
      categoryIds: [deportes.id],
      versions: [{ categoryIds: [deportes.id] }],
    });
    expect(await readPost(onlyVersion.id)).toMatchObject({
      categoryIds: [cultura.id],
      versions: [{ categoryIds: [deportes.id] }],
      hasChanges: true,
    });
    expect((await readPost(trashed.id)).categoryIds).toEqual([deportes.id]);
    expect((await readPost(other.id)).categoryIds).toEqual([cultura.id]);
    expect(vi.mocked(updateTag).mock.calls).toEqual([
      ["categories"],
      ["posts"],
    ]);
  });

  it("moves an old version of a post that no longer uses it", async () => {
    const futbol = await saveCategory({ name: "Fútbol", slug: "futbol" });
    const deportes = await saveCategory({ name: "Deportes", slug: "deportes" });
    const { id, publishedVersionId } = await savePost({
      authorId: adminId,
      title: "Final",
      categoryIds: [futbol.id],
      state: "published",
    });
    await db
      .update(posts)
      .set({ publishedVersionId: null })
      .where(eq(posts.id, id));
    await db.delete(postCategories);

    await deleteCategory(futbol.id, { moveToId: deportes.id });

    expect(await readPost(id)).toMatchObject({
      categoryIds: [],
      versions: [{ id: publishedVersionId, categoryIds: [deportes.id] }],
    });
  });

  it("leads the deleted category's addresses to the chosen one", async () => {
    const futbol = await saveCategory({ name: "Fútbol", slug: "futbol" });
    const deportes = await saveCategory({ name: "Deportes", slug: "deportes" });
    await db.insert(categoryOldSlugs).values([
      { slug: "balompie", categoryId: futbol.id },
      { slug: "juegos", categoryId: deportes.id },
    ]);
    await savePost({ authorId: adminId, categoryIds: [futbol.id] });

    await deleteCategory(futbol.id, { moveToId: deportes.id });

    expect(await savedOldSlugs()).toEqual([
      { slug: "balompie", categoryId: deportes.id },
      { slug: "futbol", categoryId: deportes.id },
      { slug: "juegos", categoryId: deportes.id },
    ]);
  });

  it("clears Con cambios only when the categories were all that differed, and never touches the last change's date", async () => {
    const futbol = await saveCategory({ name: "Fútbol", slug: "futbol" });
    const deportes = await saveCategory({ name: "Deportes", slug: "deportes" });
    const updatedAt = new Date("2026-12-01T12:00:00Z");
    const both = {
      authorId: adminId,
      title: "Final",
      categoryIds: [futbol.id, deportes.id],
      state: "changes" as const,
      updatedAt,
    };
    const onlyCategories = await savePost({
      ...both,
      published: { categoryIds: [futbol.id] },
    });
    const alsoTitle = await savePost({
      ...both,
      published: { categoryIds: [futbol.id], title: "La final" },
    });

    await deleteCategory(futbol.id, { moveToId: deportes.id });

    expect(await readPost(onlyCategories.id)).toMatchObject({
      hasChanges: false,
      updatedAt,
    });
    expect(await readPost(alsoTitle.id)).toMatchObject({
      hasChanges: true,
      updatedAt,
    });
  });

  it("leads the addresses to the chosen one also when its last post is gone meanwhile", async () => {
    const futbol = await saveCategory({ name: "Fútbol", slug: "futbol" });
    const deportes = await saveCategory({ name: "Deportes", slug: "deportes" });

    const result = await deleteCategory(futbol.id, { moveToId: deportes.id });

    expect(result).toEqual({});
    expect(await savedOldSlugs()).toEqual([
      { slug: "futbol", categoryId: deportes.id },
    ]);
  });

  it("moves a post of 20 categories", async () => {
    const ids: number[] = [];
    for (let index = 1; index <= 21; index++) {
      const { id } = await saveCategory({
        name: `Categoría ${index}`,
        slug: `categoria-${index}`,
      });
      ids.push(id);
    }
    const { id } = await savePost({
      authorId: adminId,
      categoryIds: ids.slice(0, 20),
    });

    await deleteCategory(ids[0]!, { moveToId: ids[20]! });

    expect((await readPost(id)).categoryIds).toEqual(ids.slice(1));
  });

  it("leads also the new address of a category renamed at that moment", async () => {
    const futbol = await saveCategory({ name: "Fútbol", slug: "futbol" });
    const deportes = await saveCategory({ name: "Deportes", slug: "deportes" });

    let deleting: ReturnType<typeof deleteCategory> | undefined;
    await db.transaction(async (tx) => {
      await tx
        .select({ id: categories.id })
        .from(categories)
        .where(eq(categories.id, futbol.id))
        .for("update");
      deleting = deleteCategory(futbol.id, { moveToId: deportes.id });
      await waitForDelete();
      await tx
        .update(categories)
        .set({ name: "Balompié", slug: "balompie" })
        .where(eq(categories.id, futbol.id));
      await tx
        .insert(categoryOldSlugs)
        .values({ slug: "futbol", categoryId: futbol.id });
    });

    expect(await deleting).toEqual({});
    expect(await savedOldSlugs()).toEqual([
      { slug: "balompie", categoryId: deportes.id },
      { slug: "futbol", categoryId: deportes.id },
    ]);
  });

  it.each([
    {
      why: "no other category is chosen",
      choose: () => null,
      error: "Elija a qué categoría pasar las notas.",
    },
    {
      why: "the chosen category no longer exists",
      choose: async () => {
        const { id } = await saveCategory({ name: "Cine", slug: "cine" });
        await db.delete(categories).where(eq(categories.id, id));
        return id;
      },
      error: "Esa categoría ya no existe. Elija otra.",
    },
    {
      why: "the chosen category is the deleted one",
      choose: (id: number) => id,
      error: "Esa categoría ya no existe. Elija otra.",
    },
  ])(
    "refuses a category with posts when $why, and changes nothing",
    async ({ choose, error }) => {
      const futbol = await saveCategory({ name: "Fútbol", slug: "futbol" });
      await db
        .insert(categoryOldSlugs)
        .values({ slug: "balompie", categoryId: futbol.id });
      const { id } = await savePost({
        authorId: adminId,
        title: "Final",
        categoryIds: [futbol.id],
        state: "published",
      });

      const result = await deleteCategory(futbol.id, {
        moveToId: await choose(futbol.id),
      });

      expect(result).toEqual({
        validationErrors: { moveToId: { _errors: [error] } },
      });
      expect(await savedSlugs()).toEqual([{ slug: "futbol" }]);
      expect(await savedOldSlugs()).toEqual([
        { slug: "balompie", categoryId: futbol.id },
      ]);
      expect(await readPost(id)).toMatchObject({
        categoryIds: [futbol.id],
        versions: [{ categoryIds: [futbol.id] }],
      });
      expect(updateTag).not.toHaveBeenCalled();
    },
  );
});

describe("while someone writes one of its posts", () => {
  it.each([
    { save: "keeps the category", kept: true },
    { save: "moves the post to the chosen one", kept: false },
  ])("waits for a save that $save", async ({ kept }) => {
    const futbol = await saveCategory({ name: "Fútbol", slug: "futbol" });
    const deportes = await saveCategory({ name: "Deportes", slug: "deportes" });
    const cultura = await saveCategory({ name: "Cultura", slug: "cultura" });
    const { id } = await savePost({
      authorId: adminId,
      categoryIds: [futbol.id],
    });

    let deleting: ReturnType<typeof deleteCategory> | undefined;
    await db.transaction(async (tx) => {
      await tx
        .select({ id: posts.id })
        .from(posts)
        .where(eq(posts.id, id))
        .for("update");
      deleting = deleteCategory(futbol.id, { moveToId: deportes.id });
      await waitForDelete();
      if (!kept) {
        await tx.delete(postCategories).where(eq(postCategories.postId, id));
      }
      await tx
        .insert(postCategories)
        .values([
          { postId: id, categoryId: cultura.id },
          ...(kept ? [] : [{ postId: id, categoryId: deportes.id }]),
        ]);
    });

    expect(await deleting).toEqual({});
    expect((await readPost(id)).categoryIds).toEqual([deportes.id, cultura.id]);
  });

  it("moves the version a publish made meanwhile", async () => {
    const futbol = await saveCategory({ name: "Fútbol", slug: "futbol" });
    const deportes = await saveCategory({ name: "Deportes", slug: "deportes" });
    const { id } = await savePost({
      authorId: adminId,
      title: "Final",
      categoryIds: [futbol.id],
    });

    let deleting: ReturnType<typeof deleteCategory> | undefined;
    await db.transaction(async (tx) => {
      await tx
        .select({ id: posts.id })
        .from(posts)
        .where(eq(posts.id, id))
        .for("update");
      deleting = deleteCategory(futbol.id, { moveToId: deportes.id });
      await waitForDelete();
      const [version] = await tx
        .insert(postVersions)
        .values({
          postId: id,
          title: "Final",
          summary: "",
          body: emptyBody,
          createdById: Number(adminId),
        })
        .returning();
      await tx
        .insert(postVersionCategories)
        .values({ versionId: version!.id, categoryId: futbol.id });
    });

    expect(await deleting).toEqual({});
    expect(await readPost(id)).toMatchObject({
      categoryIds: [deportes.id],
      versions: [{ categoryIds: [deportes.id] }],
    });
  });

  it("moves a post filed under it while it waited", async () => {
    const futbol = await saveCategory({ name: "Fútbol", slug: "futbol" });
    const deportes = await saveCategory({ name: "Deportes", slug: "deportes" });
    const first = await savePost({
      authorId: adminId,
      categoryIds: [futbol.id],
    });
    const second = await savePost({ authorId: adminId });

    let deleting: ReturnType<typeof deleteCategory> | undefined;
    await db.transaction(async (tx) => {
      await tx
        .select({ id: posts.id })
        .from(posts)
        .where(eq(posts.id, first.id))
        .for("update");
      deleting = deleteCategory(futbol.id, { moveToId: deportes.id });
      await waitForDelete();
      await tx
        .insert(postCategories)
        .values({ postId: second.id, categoryId: futbol.id });
    });

    expect(await deleting).toEqual({});
    expect((await readPost(first.id)).categoryIds).toEqual([deportes.id]);
    expect((await readPost(second.id)).categoryIds).toEqual([deportes.id]);
  });
});

describe("the database", () => {
  it.each([
    { where: "a post", published: { categoryIds: [] } },
    { where: "a version", published: undefined },
  ])("refuses deleting a category $where still uses", async ({ published }) => {
    const { id } = await saveCategory({ name: "Fútbol", slug: "futbol" });
    await savePost({
      authorId: adminId,
      title: "Final",
      categoryIds: published ? [id] : [],
      state: "changes",
      published: published ?? { categoryIds: [id] },
    });

    await expect(
      db.delete(categories).where(eq(categories.id, id)),
    ).rejects.toMatchObject({ cause: { code: "23503" } });
    expect(await savedSlugs()).toEqual([{ slug: "futbol" }]);
  });
});
