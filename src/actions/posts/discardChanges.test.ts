import { updateTag } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import { categories, images, posts } from "@/lib/db/schema";

import { saveCategory } from "../../../tests/helpers/categories";
import { saveImage } from "../../../tests/helpers/images";
import { logInToRequest } from "../../../tests/helpers/nextRequest";
import {
  photoBody,
  readPost,
  savePost,
  textBody,
} from "../../../tests/helpers/posts";

import { discardChanges } from "./discardChanges";

vi.mock("next/headers", () => import("../../../tests/helpers/nextRequest"));
vi.mock("next/cache", () => ({ updateTag: vi.fn() }));

beforeEach(async () => {
  await db.delete(posts);
  await db.delete(images);
  await db.delete(categories);
  await db.delete(user);
  vi.mocked(updateTag).mockClear();
});

async function savePostWithChanges(authorId: string) {
  const cultura = await saveCategory({ name: "Cultura", slug: "cultura" });
  const cine = await saveCategory({ name: "Cine", slug: "cine" });
  const interior = await saveCategory({ name: "Interior", slug: "interior" });
  const cover = await saveImage({ alt: "La publicada" });
  const published = {
    title: "Original",
    summary: "La bajada",
    caption: "La plaza",
    body: textBody("El texto"),
    categoryIds: [cultura.id, cine.id],
  };
  const { id } = await savePost({
    authorId,
    title: "Cambiada",
    summary: "",
    body: textBody("Otro texto"),
    coverImageId: (await saveImage({ alt: "La nueva" })).id,
    caption: "Otro epígrafe",
    categoryIds: [cine.id, interior.id],
    state: "changes",
    published: { ...published, coverImageId: cover.id },
    slug: "original",
  });
  return { id, published, cover };
}

describe("discardChanges", () => {
  it("brings back the published version with its categories, returns it and makes no version", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    const { id, published, cover } = await savePostWithChanges(admin.id);
    const { publishedVersionId } = await readPost(id);

    const result = await discardChanges(id);

    expect(result).toEqual({ data: { ...published, cover } });
    const post = await readPost(id);
    expect(post).toMatchObject({
      ...published,
      coverImageId: cover.id,
      hasChanges: false,
      publishedVersionId,
      slug: "original",
    });
    expect(post.versions).toHaveLength(1);
    expect(vi.mocked(updateTag).mock.calls).toEqual([["posts"]]);
  });

  it("returns the published text with its photos whole", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    const cultura = await saveCategory({ name: "Cultura", slug: "cultura" });
    const image = await saveImage({ alt: "La zanja" });
    const { id } = await savePost({
      authorId: admin.id,
      categoryIds: [cultura.id],
      body: textBody("Sin la foto"),
      state: "changes",
      published: { body: photoBody(image.id, "El martes") },
    });

    const result = await discardChanges(id);

    expect(result.data?.body.root.children).toEqual([
      { type: "photo", image, caption: "El martes" },
    ]);
    expect((await readPost(id)).body).toEqual(photoBody(image.id, "El martes"));
  });

  it("leaves alone the categories both have, so deleting one meanwhile never locks", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    const { id, published } = await savePostWithChanges(admin.id);
    const [, kept] = published.categoryIds;
    const filedAt = () =>
      db.query.postCategories.findFirst({
        columns: { createdAt: true },
        where: { postId: id, categoryId: kept },
      });
    const before = await filedAt();

    await discardChanges(id);

    expect(await filedAt()).toEqual(before);
  });

  it("refuses a draft, which has nothing to go back to, and changes nothing", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    const { id } = await savePost({ authorId: admin.id, title: "Borrador" });
    const before = await readPost(id);

    expect(await discardChanges(id)).toEqual({
      serverError: "La nota no está publicada.",
    });
    expect(await readPost(id)).toEqual(before);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("refuses a post deleted forever", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    const { id } = await savePost({ authorId: admin.id });
    await db.delete(posts);

    expect(await discardChanges(id)).toEqual({
      serverError: "La nota ya no existe.",
    });
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("refuses a post in the Papelera, and changes nothing", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    const { id } = await savePostWithChanges(admin.id);
    await db.update(posts).set({ trashedAt: new Date() });
    const before = await readPost(id);

    expect(await discardChanges(id)).toEqual({
      serverError: "La nota ya no existe.",
    });
    expect(await readPost(id)).toEqual(before);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("refuses an Invitado on their own post, and changes nothing", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const { id } = await savePostWithChanges(guest.id);
    const before = await readPost(id);

    expect(await discardChanges(id)).toEqual({
      serverError: "No tiene permiso",
    });
    expect(await readPost(id)).toEqual(before);
    expect(updateTag).not.toHaveBeenCalled();
  });
});
