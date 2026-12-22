import { updateTag } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import { categories, images, posts, postVersions } from "@/lib/db/schema";
import { emptyBody } from "@/lib/validation/postBody";

import { saveCategory } from "../../../tests/helpers/categories";
import { saveImage } from "../../../tests/helpers/images";
import { logInToRequest } from "../../../tests/helpers/nextRequest";
import { readPost, savePost, textBody } from "../../../tests/helpers/posts";
import { saveStaff } from "../../../tests/helpers/testAuth";

import { publishPost } from "./publishPost";

vi.mock("next/headers", () => import("../../../tests/helpers/nextRequest"));
vi.mock("next/cache", () => ({ updateTag: vi.fn() }));

let admin: { id: string };
let cultura: { id: number };
let cine: { id: number };
let cover: { id: number };

beforeEach(async () => {
  await db.delete(posts);
  await db.delete(images);
  await db.delete(categories);
  await db.delete(user);
  admin = await logInToRequest("admin@botica.test", "admin");
  cultura = await saveCategory({ name: "Cultura", slug: "cultura" });
  cine = await saveCategory({ name: "Cine", slug: "cine" });
  cover = await saveImage();
  vi.mocked(updateTag).mockClear();
});

function refreshedTags() {
  return vi.mocked(updateTag).mock.calls.flat();
}

describe("publishPost", () => {
  it("freezes a complete draft in a version with its categories, and gives it its address and first date", async () => {
    const guest = await saveStaff("invitado@botica.test", "guest");
    const { id } = await savePost({
      authorId: guest.id,
      title: "¡Llueve en Añatuya!",
      summary: "Cayeron 80 milímetros.",
      body: textBody("El texto"),
      coverImageId: cover.id,
      caption: "La plaza",
      categoryIds: [cultura.id, cine.id],
    });
    const before = new Date();

    const result = await publishPost(id);

    expect(result).toEqual({});
    const post = await readPost(id);
    expect(post).toMatchObject({
      slug: "llueve-en-anatuya",
      hasChanges: false,
      authorId: Number(guest.id),
      versions: [
        {
          id: post.publishedVersionId,
          title: "¡Llueve en Añatuya!",
          summary: "Cayeron 80 milímetros.",
          body: textBody("El texto"),
          coverImageId: cover.id,
          caption: "La plaza",
          categoryIds: [cultura.id, cine.id],
          createdById: Number(admin.id),
        },
      ],
    });
    expect(post.firstPublishedAt!.getTime()).toBeGreaterThanOrEqual(
      before.getTime(),
    );
    expect(refreshedTags().sort()).toEqual(["categories", "posts"]);
  });

  it("publishes a post without a text or a caption, which may be empty", async () => {
    const { id } = await savePost({
      authorId: admin.id,
      title: "Llueve",
      summary: "En Loreto",
      coverImageId: cover.id,
      categoryIds: [cultura.id],
    });

    expect(await publishPost(id)).toEqual({});

    expect((await readPost(id)).versions).toMatchObject([
      { body: emptyBody, caption: "" },
    ]);
  });

  it.each([
    [{ title: "" }, "No se puede publicar. Falta: Título."],
    // Nothing in it can make an address.
    [{ title: "¿¡...!?" }, "No se puede publicar. Falta: Título."],
    [{ summary: "" }, "No se puede publicar. Falta: Bajada."],
    [{ categoryIds: [] }, "No se puede publicar. Falta: Una categoría."],
    [
      { coverImageId: undefined },
      "No se puede publicar. Falta: Foto de portada.",
    ],
    [
      { title: "", summary: "", categoryIds: [], coverImageId: undefined },
      "No se puede publicar. Falta: Título, Bajada, Una categoría, Foto de portada.",
    ],
  ])(
    "refuses a post with %j, says what is missing and changes nothing",
    async (missing, serverError) => {
      const { id } = await savePost({
        authorId: admin.id,
        title: "Llueve",
        summary: "En Loreto",
        coverImageId: cover.id,
        categoryIds: [cultura.id],
        ...missing,
      });
      const before = await readPost(id);

      const result = await publishPost(id);

      expect(result).toEqual({ serverError });
      expect(await readPost(id)).toEqual(before);
      expect(updateTag).not.toHaveBeenCalled();
    },
  );

  it("numbers a taken address from the second post on", async () => {
    const publishLluvia = async (title: string) => {
      const { id } = await savePost({
        authorId: admin.id,
        title,
        summary: "En Loreto",
        coverImageId: cover.id,
        categoryIds: [cultura.id],
      });
      await publishPost(id);
      return (await readPost(id)).slug;
    };

    expect(await publishLluvia("Lluvia fuerte")).toBe("lluvia-fuerte");
    expect(await publishLluvia("Lluvia")).toBe("lluvia");
    expect(await publishLluvia("LLUVIA")).toBe("lluvia-2");
    expect(await publishLluvia("Lluvia")).toBe("lluvia-3");
    expect(await publishLluvia("Lluvia 2")).toBe("lluvia-2-2");
  });

  it("gives different addresses to posts with one title published at the same moment", async () => {
    const same = {
      authorId: admin.id,
      title: "Lluvia",
      summary: "En Loreto",
      coverImageId: cover.id,
      categoryIds: [cultura.id],
    };
    const saved = [];
    for (let index = 0; index < 5; index++) saved.push(await savePost(same));

    const results = await Promise.all(saved.map(({ id }) => publishPost(id)));

    expect(results).toEqual([{}, {}, {}, {}, {}]);
    const slugs = await Promise.all(
      saved.map(async ({ id }) => (await readPost(id)).slug),
    );
    expect(slugs.sort()).toEqual([
      "lluvia",
      "lluvia-2",
      "lluvia-3",
      "lluvia-4",
      "lluvia-5",
    ]);
  });

  describe("on a published post", () => {
    const firstPublishedAt = new Date("2026-03-02T12:00:00Z");

    function savePublished(changes: { categoryIds?: number[] } = {}) {
      return savePost({
        authorId: admin.id,
        title: "Corregida",
        summary: "La bajada",
        coverImageId: cover.id,
        body: textBody("El texto"),
        categoryIds: [cultura.id],
        state: "changes",
        published: { title: "Original", categoryIds: [cultura.id] },
        slug: "original",
        firstPublishedAt,
        ...changes,
      });
    }

    it("makes a new version of the changes, and keeps the old one, the address and the first date", async () => {
      const { id, publishedVersionId } = await savePublished();

      expect(await publishPost(id)).toEqual({});

      const post = await readPost(id);
      expect(post).toMatchObject({
        slug: "original",
        firstPublishedAt,
        hasChanges: false,
        versions: [
          { id: publishedVersionId, title: "Original" },
          { id: post.publishedVersionId, title: "Corregida" },
        ],
      });
      expect(post.publishedVersionId).not.toBe(publishedVersionId);
      expect(refreshedTags()).toEqual(["posts"]);
    });

    it("refreshes the categories too when the published ones change", async () => {
      const { id } = await savePublished({ categoryIds: [cine.id] });

      await publishPost(id);

      expect((await readPost(id)).versions[1]!.categoryIds).toEqual([cine.id]);
      expect(refreshedTags().sort()).toEqual(["categories", "posts"]);
    });

    it("refuses changes that leave it incomplete, and readers keep what they see", async () => {
      const { id } = await savePublished({ categoryIds: [] });
      const before = await readPost(id);

      expect(await publishPost(id)).toEqual({
        serverError: "No se puede publicar. Falta: Una categoría.",
      });
      expect(await readPost(id)).toEqual(before);
      expect(updateTag).not.toHaveBeenCalled();
    });

    it("makes no second version when there is nothing new to publish, as on a double click", async () => {
      const { id } = await savePublished();

      const results = await Promise.all([publishPost(id), publishPost(id)]);

      expect(results).toEqual([{}, {}]);
      expect((await readPost(id)).versions).toHaveLength(2);
    });
  });

  it("publishes an unpublished post again at its address, with its first date", async () => {
    const firstPublishedAt = new Date("2026-03-02T12:00:00Z");
    const { id } = await savePost({
      authorId: admin.id,
      title: "Otro título",
      summary: "La bajada",
      coverImageId: cover.id,
      categoryIds: [cultura.id],
      slug: "el-primero",
      state: "published",
      firstPublishedAt,
    });
    await db.update(posts).set({ publishedVersionId: null });

    await publishPost(id);

    expect(await readPost(id)).toMatchObject({
      slug: "el-primero",
      firstPublishedAt,
      publishedVersionId: expect.any(Number),
    });
  });

  it("refuses a post deleted forever", async () => {
    const { id } = await savePost({ authorId: admin.id });
    await db.delete(posts);

    expect(await publishPost(id)).toEqual({
      serverError: "La nota ya no existe.",
    });
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("refuses a complete post in the Papelera, and changes nothing", async () => {
    const { id } = await savePost({
      authorId: admin.id,
      title: "Llueve",
      summary: "En Loreto",
      coverImageId: cover.id,
      categoryIds: [cultura.id],
      trashedAt: new Date(),
    });
    const before = await readPost(id);

    expect(await publishPost(id)).toEqual({
      serverError: "La nota ya no existe.",
    });
    expect(await readPost(id)).toEqual(before);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("refuses an Invitado, on their own post too, and changes nothing", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const { id } = await savePost({
      authorId: guest.id,
      title: "Llueve",
      summary: "En Loreto",
      coverImageId: cover.id,
      categoryIds: [cultura.id],
    });
    const before = await readPost(id);

    expect(await publishPost(id)).toEqual({ serverError: "No tiene permiso" });

    expect(await readPost(id)).toEqual(before);
    expect(await db.$count(postVersions)).toBe(0);
    expect(updateTag).not.toHaveBeenCalled();
  });
});
