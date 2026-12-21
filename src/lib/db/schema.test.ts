import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import {
  categories,
  postCategories,
  posts,
  postVersionCategories,
  postVersions,
} from "@/lib/db/schema";

import { saveCategory } from "../../../tests/helpers/categories";
import { savePost } from "../../../tests/helpers/posts";
import { saveStaff } from "../../../tests/helpers/testAuth";

beforeEach(async () => {
  await db.delete(posts);
  await db.delete(categories);
  await db.delete(user);
});

describe("the posts tables", () => {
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
