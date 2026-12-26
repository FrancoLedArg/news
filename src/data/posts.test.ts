import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import { categories, images, posts } from "@/lib/db/schema";
import { emptyBody } from "@/lib/validation/postBody";

import { saveCategory } from "../../tests/helpers/categories";
import { saveImage } from "../../tests/helpers/images";
import { logInToRequest } from "../../tests/helpers/nextRequest";
import { photoBody, savePost, textBody } from "../../tests/helpers/posts";
import { saveStaff } from "../../tests/helpers/testAuth";

import {
  getPost,
  getPostOverview,
  getPostsList,
  getTrashedPosts,
} from "./posts";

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

describe("getTrashedPosts", () => {
  it("gives an Administrador everyone's posts in the Papelera, the last one deleted first", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    const ana = await saveStaff("ana@botica.test", "guest");
    const cultura = await saveCategory({ name: "Cultura", slug: "cultura" });
    const cover = await saveImage();
    const older = await savePost({
      authorId: admin.id,
      title: "Borrada antes",
      trashedAt: new Date("2026-03-01T12:00:00Z"),
    });
    const newer = await savePost({
      authorId: ana.id,
      title: "Borrada después",
      coverImageId: cover.id,
      categoryIds: [cultura.id],
      state: "published",
      trashedAt: new Date("2026-03-02T12:00:00Z"),
    });
    await savePost({ authorId: admin.id, title: "En la lista" });

    expect(await getTrashedPosts()).toEqual([
      {
        id: newer.id,
        title: "Borrada después",
        trashedAt: new Date("2026-03-02T12:00:00Z"),
        author: { name: "ana" },
        cover: { filename: cover.filename },
        categories: [{ name: "Cultura" }],
      },
      {
        id: older.id,
        title: "Borrada antes",
        trashedAt: new Date("2026-03-01T12:00:00Z"),
        author: { name: "admin" },
        cover: null,
        categories: [],
      },
    ]);
  });

  it("keeps from an Invitado a post of theirs that was published when it was deleted", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    for (const state of ["draft", "published", "changes"] as const) {
      await savePost({
        authorId: guest.id,
        title: state,
        state,
        trashedAt: new Date(),
      });
    }

    const rows = await getTrashedPosts();

    expect(rows.map(({ title }) => title)).toEqual(["draft"]);
  });

  it("gives an Invitado only their own", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    await savePostsOf(guest, "invitado");
    await savePostsOf(await saveStaff("ana@botica.test", "guest"), "ana");

    const rows = await getTrashedPosts();

    expect(rows.map(({ title }) => title)).toEqual(["Borrada de invitado"]);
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
      body: textBody("Cayeron 80 milímetros."),
      coverImageId: cover.id,
      caption: "La plaza",
      categoryIds: [cultura.id],
    });

    expect(await getPost(id)).toEqual({
      title: "Llueve",
      summary: "En Loreto",
      cover,
      caption: "La plaza",
      body: textBody("Cayeron 80 milímetros."),
      categoryIds: [cultura.id],
      state: "draft",
      siteUrl: null,
    });
  });

  it("gives each photo of the text whole, and a card whose photo is gone without one", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const zanja = await saveImage({ alt: "La zanja" });
    const plaza = await saveImage({ alt: "La plaza" });
    const { root } = photoBody(zanja.id, "El martes");
    const { id } = await savePost({
      authorId: guest.id,
      body: {
        root: {
          ...root,
          children: [
            ...root.children,
            ...photoBody(plaza.id).root.children,
            ...photoBody(plaza.id + 1).root.children,
            ...textBody("Un párrafo").root.children,
          ],
        },
      },
    });

    expect((await getPost(id))?.body.root.children).toEqual([
      { type: "photo", image: zanja, caption: "El martes" },
      { type: "photo", image: plaza, caption: "" },
      { type: "photo", image: null, caption: "" },
      ...textBody("Un párrafo").root.children,
    ]);
  });

  it("gives an empty draft as empty fields", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const { id } = await savePost({ authorId: guest.id });

    expect(await getPost(id)).toEqual({
      title: "",
      summary: "",
      cover: null,
      caption: "",
      body: emptyBody,
      categoryIds: [],
      state: "draft",
      siteUrl: null,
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

  it("gives nobody a post in the Papelera", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    const { id } = await savePost({
      authorId: admin.id,
      trashedAt: new Date(),
    });

    expect(await getPost(id)).toBeUndefined();
  });
});

describe("getPostOverview", () => {
  it("gives a published post's facts, its text as staff last wrote it, and where readers find it", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const cultura = await saveCategory({ name: "Cultura", slug: "cultura" });
    const agro = await saveCategory({ name: "Ágro", slug: "agro" });
    const { id } = await savePost({
      authorId: guest.id,
      title: "Llueve en Añatuya",
      categoryIds: [cultura.id, agro.id],
      state: "changes",
      published: { title: "Llueve en Loreto", categoryIds: [cultura.id] },
      slug: "llueve-en-loreto",
      firstPublishedAt: new Date("2026-03-01T12:00:00Z"),
      updatedAt: new Date("2026-03-02T12:00:00Z"),
    });

    const { siteUrl, ...facts } = (await getPostOverview(id))!;

    expect(facts).toEqual({
      title: "Llueve en Añatuya",
      state: "changes",
      categories: [{ name: "Ágro" }, { name: "Cultura" }],
      author: { name: "invitado" },
      firstPublishedAt: new Date("2026-03-01T12:00:00Z"),
      updatedAt: new Date("2026-03-02T12:00:00Z"),
    });
    expect(siteUrl).toMatch(/^http.+\/post\/llueve-en-loreto$/);
  });

  it("gives no address on the site to a post that was unpublished, though it keeps its own", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    const { id } = await savePost({ authorId: admin.id, slug: "llueve" });

    expect(await getPostOverview(id)).toMatchObject({
      state: "draft",
      siteUrl: null,
    });
    expect(await getPost(id)).toMatchObject({ siteUrl: null });
  });

  it("gives an Administrador anyone's post, but an Invitado nothing of another writer's", async () => {
    const ana = await saveStaff("ana@botica.test", "guest");
    const { id } = await savePost({ authorId: ana.id, state: "published" });

    await logInToRequest("admin@botica.test", "admin");
    expect(await getPostOverview(id)).toMatchObject({ state: "published" });

    await logInToRequest("invitado@botica.test", "guest");
    expect(await getPostOverview(id)).toBeUndefined();
  });

  it("gives nobody a post in the Papelera", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    const { id } = await savePost({
      authorId: admin.id,
      state: "published",
      trashedAt: new Date(),
    });

    expect(await getPostOverview(id)).toBeUndefined();
  });
});
