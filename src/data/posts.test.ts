import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import { categories, images, posts } from "@/lib/db/schema";

import { saveCategory } from "../../tests/helpers/categories";
import { saveImage } from "../../tests/helpers/images";
import { logInToRequest } from "../../tests/helpers/nextRequest";
import { savePost } from "../../tests/helpers/posts";
import { saveStaff } from "../../tests/helpers/testAuth";

import { getPost, getPostsList } from "./posts";

vi.mock("next/headers", () => import("../../tests/helpers/nextRequest"));

const noFilters = {
  q: "",
  category: [],
  author: [],
  order: "oldest",
  page: 1,
} as const;

beforeEach(async () => {
  await db.delete(posts);
  await db.delete(images);
  await db.delete(categories);
  await db.delete(user);
});

async function savePostsOf(author: { id: string }, name: string) {
  await savePost({ authorId: author.id, title: `Nota de ${name}` });
  await savePost({
    authorId: author.id,
    title: `Borrada de ${name}`,
    trashedAt: new Date(),
  });
}

describe("getPostsList", () => {
  it("gives an Administrador everyone's posts outside the Papelera", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    await savePostsOf(admin, "admin");
    await savePostsOf(await saveStaff("ana@botica.test", "guest"), "ana");

    const { rows, matchCount, total } = await getPostsList(noFilters);

    expect(rows.map(({ title }) => title)).toEqual([
      "Nota de admin",
      "Nota de ana",
    ]);
    expect({ matchCount, total }).toEqual({ matchCount: 2, total: 2 });
  });

  it("gives an Invitado only their own posts, whatever author they ask for", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const ana = await saveStaff("ana@botica.test", "guest");
    await savePostsOf(guest, "invitado");
    await savePostsOf(ana, "ana");

    const { rows, matchCount, total } = await getPostsList({
      ...noFilters,
      author: [Number(ana.id)],
    });

    expect(rows.map(({ title }) => title)).toEqual(["Nota de invitado"]);
    expect({ matchCount, total }).toEqual({ matchCount: 1, total: 1 });
  });
});

describe("getPost", () => {
  it("gives an Invitado what the database holds of their own post", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const cultura = await saveCategory({ name: "Cultura", slug: "cultura" });
    const cover = await saveImage({ alt: "La plaza bajo el agua" });
    const { id } = await savePost({
      authorId: guest.id,
      title: "Llueve",
      summary: "En Loreto",
      body: "Cayeron 80 milímetros.",
      coverImageId: cover.id,
      caption: "La plaza",
      categoryIds: [cultura.id],
    });

    expect(await getPost(id)).toEqual({
      title: "Llueve",
      summary: "En Loreto",
      cover,
      caption: "La plaza",
      body: "Cayeron 80 milímetros.",
      categoryIds: [cultura.id],
      state: "draft",
    });
  });

  it("gives an empty draft as empty fields", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const { id } = await savePost({ authorId: guest.id });

    expect(await getPost(id)).toEqual({
      title: "",
      summary: "",
      cover: null,
      caption: "",
      body: "",
      categoryIds: [],
      state: "draft",
    });
  });

  it("gives an Administrador anyone's post, but an Invitado nothing of another writer's", async () => {
    const ana = await saveStaff("ana@botica.test", "guest");
    const { id } = await savePost({ authorId: ana.id, state: "changes" });

    await logInToRequest("admin@botica.test", "admin");
    expect(await getPost(id)).toMatchObject({ state: "changes" });

    await logInToRequest("invitado@botica.test", "guest");
    expect(await getPost(id)).toBeUndefined();
  });
});
