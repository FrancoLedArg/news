import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import {
  categories,
  images,
  postCategories,
  posts,
  postVersionCategories,
  postVersions,
} from "@/lib/db/schema";
import { slugify } from "@/utils/slugify";

import { saveCategory } from "../../../tests/helpers/categories";
import { saveImage } from "../../../tests/helpers/images";
import { savePost } from "../../../tests/helpers/posts";
import { saveStaff } from "../../../tests/helpers/testAuth";

beforeEach(async () => {
  await db.delete(posts);
  await db.delete(categories);
  await db.delete(user);
});

describe("the posts tables", () => {
  it.each([
    "Política de precios",
    "¿Qué pasó con el 50 % del Ñandú?",
    "À la carte: Çanakkale",
    "  -- raro_título -- ",
    "Pala\u00adbra con un guion invisible\u200b",
    "Pegado\u202c de otro\u202cprograma 5\ufe0f\u20e3x",
    "",
  ])(
    "keep the title %j as slugify writes it, for the search",
    async (title) => {
      const author = await saveStaff("autor@botica.test");
      const { id } = await savePost({ authorId: author.id, title });

      const saved = await db.query.posts.findFirst({ where: { id } });

      expect(saved).toHaveProperty("searchTitle", slugify(title));
    },
  );

  it("refuse deleting a category a post's working copy uses", async () => {
    const author = await saveStaff("autor@botica.test");
    const category = await saveCategory({ name: "Cine", slug: "cine" });
    await savePost({ authorId: author.id, categoryIds: [category.id] });

    await expect(
      db.delete(categories).where(eq(categories.id, category.id)),
    ).rejects.toThrow();
  });

  it("refuse deleting a category only an old version uses", async () => {
    const author = await saveStaff("autor@botica.test");
    const category = await saveCategory({ name: "Cine", slug: "cine" });
    await savePost({
      authorId: author.id,
      title: "Estreno",
      categoryIds: [category.id],
      state: "published",
    });
    await db.delete(postCategories);

    await expect(
      db.delete(categories).where(eq(categories.id, category.id)),
    ).rejects.toThrow();
  });

  it("refuse deleting a photo only an old version uses", async () => {
    const author = await saveStaff("autor@botica.test");
    const { id } = await saveImage();
    await savePost({
      authorId: author.id,
      state: "changes",
      published: { coverImageId: id },
    });

    await expect(db.delete(images)).rejects.toThrow();
  });

  it("delete a post's categories and versions with it, and keep the categories", async () => {
    const author = await saveStaff("autor@botica.test");
    const category = await saveCategory({ name: "Cine", slug: "cine" });
    const post = await savePost({
      authorId: author.id,
      title: "Estreno",
      categoryIds: [category.id],
      state: "changes",
    });

    await db.delete(posts).where(eq(posts.id, post.id));

    expect(await db.$count(postCategories)).toBe(0);
    expect(await db.$count(postVersions)).toBe(0);
    expect(await db.$count(postVersionCategories)).toBe(0);
    expect(await db.$count(categories)).toBe(1);
  });
});
