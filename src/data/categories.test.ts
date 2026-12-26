import { beforeEach, describe, expect, it, vi } from "vitest";

import { publishPost } from "@/actions/posts/publishPost";
import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import {
  categories,
  posts,
  postVersionCategories,
  postVersions,
} from "@/lib/db/schema";

import { saveCategory } from "../../tests/helpers/categories";
import { saveImage } from "../../tests/helpers/images";
import { logInToRequest } from "../../tests/helpers/nextRequest";
import { savePost } from "../../tests/helpers/posts";

import {
  getCategoriesList,
  getCategory,
  getCategoryOptions,
  getCategoryPosts,
  getCategoryUse,
} from "./categories";

vi.mock("next/headers", () => import("../../tests/helpers/nextRequest"));
vi.mock("next/cache", () => ({ updateTag: vi.fn() }));

beforeEach(async () => {
  await db.delete(posts);
  await db.delete(categories);
  await db.delete(user);
});

describe("an Invitado", () => {
  beforeEach(async () => {
    await logInToRequest("invitado@botica.test", "guest");
  });

  it("is refused the categories list", async () => {
    await expect(
      getCategoriesList({ q: "", order: "newest", page: 1 }),
    ).rejects.toThrow(/forbidden/);
  });

  it("is refused a category's posts", async () => {
    const { id } = await saveCategory({ name: "Cine", slug: "cine" });

    await expect(getCategoryPosts({ id, page: 1 })).rejects.toThrow(
      /forbidden/,
    );
  });

  it("is refused what deleting a category would touch", async () => {
    const { id } = await saveCategory({ name: "Cine", slug: "cine" });

    await expect(getCategoryUse(id)).rejects.toThrow(/forbidden/);
  });

  it("gets no category", async () => {
    const { id } = await saveCategory({ name: "Cine", slug: "cine" });

    expect(await getCategory(id)).toBeUndefined();
  });

  it("gets the options to filter posts, A to Z", async () => {
    await saveCategory({ name: "Turismo", slug: "turismo" });
    await saveCategory({ name: "Ámbito rural", slug: "ambito-rural" });

    expect((await getCategoryOptions()).map(({ label }) => label)).toEqual([
      "Ámbito rural",
      "Turismo",
    ]);
  });
});

describe("an Administrador", () => {
  it("gets a category, and nothing for an unknown one", async () => {
    await logInToRequest("admin@botica.test", "admin");
    const { id } = await saveCategory({ name: "Cine", slug: "cine" });

    expect(await getCategory(id)).toMatchObject({ name: "Cine" });
    expect(await getCategory(id + 1)).toBeUndefined();
  });
});

describe("the posts readers see in a category", () => {
  let authorId: string;
  beforeEach(async () => {
    authorId = (await logInToRequest("admin@botica.test", "admin")).id;
  });

  // What the list and the Resumen say of one category.
  async function shownIn(id: number) {
    const { rows } = await getCategoriesList({
      q: "",
      order: "newest",
      page: 1,
    });
    const resumen = await getCategoryPosts({ id, page: 1 });
    return {
      count: rows.find((row) => row.id === id)?.postCount,
      total: resumen?.total,
      titles: resumen?.rows.map(({ title }) => title),
    };
  }

  it("are its published ones, also with unpublished changes, newest first", async () => {
    const { id } = await saveCategory({ name: "Cine", slug: "cine" });
    const { id: otherId } = await saveCategory({
      name: "Teatro",
      slug: "teatro",
    });
    await savePost({
      authorId,
      title: "Publicada",
      categoryIds: [id, otherId],
      state: "published",
    });
    await savePost({
      authorId,
      title: "Con cambios",
      categoryIds: [id],
      state: "changes",
    });
    await savePost({
      authorId,
      title: "De otra",
      categoryIds: [otherId],
      state: "published",
    });

    expect(await shownIn(id)).toEqual({
      count: 2,
      total: 2,
      titles: ["Con cambios", "Publicada"],
    });
  });

  it("leave out drafts and the Papelera", async () => {
    const { id } = await saveCategory({ name: "Cine", slug: "cine" });
    await savePost({ authorId, title: "Borrador", categoryIds: [id] });
    await savePost({
      authorId,
      title: "Eliminada",
      categoryIds: [id],
      state: "published",
      trashedAt: new Date(),
    });

    expect(await shownIn(id)).toEqual({ count: 0, total: 0, titles: [] });
  });

  it("follow the published version, whatever the unpublished changes or an older version say", async () => {
    const left = await saveCategory({ name: "Cine", slug: "cine" });
    const joined = await saveCategory({ name: "Teatro", slug: "teatro" });
    const post = await savePost({
      authorId,
      title: "Cambia de categoría",
      summary: "Lo que se sabe.",
      coverImageId: (await saveImage()).id,
      categoryIds: [joined.id],
      state: "changes",
      published: { categoryIds: [left.id] },
    });

    expect((await shownIn(left.id)).count).toBe(1);
    expect((await shownIn(left.id)).titles).toEqual(["Cambia de categoría"]);
    expect((await shownIn(joined.id)).count).toBe(0);
    expect((await shownIn(joined.id)).titles).toEqual([]);

    expect(await publishPost(post.id)).toEqual({});

    expect((await shownIn(left.id)).count).toBe(0);
    expect((await shownIn(left.id)).titles).toEqual([]);
    expect((await shownIn(joined.id)).count).toBe(1);
    expect((await shownIn(joined.id)).titles).toEqual(["Cambia de categoría"]);
  });

  it("come with what the table shows", async () => {
    const { id } = await saveCategory({ name: "Cine", slug: "cine" });
    await savePost({
      authorId,
      title: "Publicada",
      categoryIds: [id],
      state: "published",
    });

    expect((await getCategoryPosts({ id, page: 1 }))?.rows).toMatchObject([
      {
        title: "Publicada",
        state: "published",
        author: { name: "admin" },
        categories: [{ name: "Cine" }],
        cover: null,
        updatedAt: expect.any(Date) as Date,
      },
    ]);
  });

  it("order the categories over every page, the newest first between equals", async () => {
    const biggest = await saveCategory({ name: "Grande", slug: "grande" });
    const second = await saveCategory({ name: "Mediana", slug: "mediana" });
    const noPosts = [];
    for (let number = 1; number <= 20; number++) {
      noPosts.push(
        await saveCategory({ name: `Tema ${number}`, slug: `tema-${number}` }),
      );
    }
    const publishedIn = [[biggest.id], [biggest.id, second.id], [biggest.id]];
    for (const categoryIds of publishedIn) {
      await savePost({ authorId, categoryIds, state: "published" });
    }
    // More posts than the biggest one has, none of them on the site.
    for (let number = 1; number <= 4; number++) {
      await savePost({ authorId, categoryIds: [noPosts[0]!.id] });
      await savePost({
        authorId,
        categoryIds: [noPosts[0]!.id],
        state: "published",
        trashedAt: new Date(),
      });
    }

    const pages = [
      await getCategoriesList({ q: "", order: "most-posts", page: 1 }),
      await getCategoriesList({ q: "", order: "most-posts", page: 2 }),
    ];

    const rows = pages.flatMap((page) => page.rows);
    expect(rows.map(({ name }) => name)).toEqual([
      "Grande",
      "Mediana",
      ...noPosts.map(({ name }) => name).reverse(),
    ]);
    expect(rows.slice(0, 3).map(({ postCount }) => postCount)).toEqual([
      3, 1, 0,
    ]);
  });
});

describe("the posts that use a category", () => {
  it("count drafts, versions and the Papelera, each post once", async () => {
    const { id: authorId } = await logInToRequest("admin@botica.test", "admin");
    const futbol = await saveCategory({ name: "Fútbol", slug: "futbol" });
    const cultura = await saveCategory({ name: "Cultura", slug: "cultura" });
    const cine = await saveCategory({ name: "Cine", slug: "cine" });
    await savePost({ authorId, categoryIds: [futbol.id, cultura.id] });
    await savePost({
      authorId,
      categoryIds: [futbol.id],
      trashedAt: new Date(),
    });
    await savePost({
      authorId,
      title: "Publicada",
      categoryIds: [futbol.id],
      state: "published",
    });
    const onlyVersions = await savePost({
      authorId,
      title: "Solo en sus versiones",
      categoryIds: [cultura.id],
      state: "changes",
      published: { categoryIds: [futbol.id] },
    });
    const [older] = await db
      .insert(postVersions)
      .values({
        postId: onlyVersions.id,
        title: "Antes",
        summary: "",
        caption: "",
        body: onlyVersions.body,
        createdById: Number(authorId),
      })
      .returning();
    await db
      .insert(postVersionCategories)
      .values({ versionId: older!.id, categoryId: futbol.id });
    await savePost({ authorId, categoryIds: [cultura.id] });

    expect(await getCategoryUse(futbol.id)).toBe(4);
    expect(await getCategoryUse(cine.id)).toBe(0);
  });
});
