import { eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import { categories, images, posts, postVersions } from "@/lib/db/schema";

import { saveCategory } from "../../../../../tests/helpers/categories";
import { saveImage } from "../../../../../tests/helpers/images";
import {
  headers,
  logInToRequest,
  logOutOfRequest,
} from "../../../../../tests/helpers/nextRequest";
import { savePost } from "../../../../../tests/helpers/posts";
import { saveStaff } from "../../../../../tests/helpers/testAuth";

import { PATCH } from "./route";

vi.mock(
  "next/headers",
  () => import("../../../../../tests/helpers/nextRequest"),
);
vi.mock("next/cache", () => ({ updateTag: vi.fn() }));

const empty = {
  title: "",
  summary: "",
  cover: null,
  caption: "",
  body: "",
  categoryIds: [],
};

async function save(
  id: number | string,
  body: unknown,
  { origin = "http://admin.localhost:3000" }: { origin?: string | null } = {},
) {
  const sent = new Headers(await headers());
  if (origin) sent.set("origin", origin);
  const session = await auth.api.getSession({ headers: sent });
  const staffId = Number(session?.user.id ?? 1);
  const request = new Request(`http://admin.localhost:3000/api/posts/${id}`, {
    method: "PATCH",
    headers: sent,
    body:
      typeof body === "string"
        ? body
        : JSON.stringify({ staffId, ...(body as object) }),
  });
  const { status } = await PATCH(request, {
    params: Promise.resolve({ id: String(id) }),
  });
  return status;
}

beforeEach(async () => {
  await db.delete(posts);
  await db.delete(images);
  await db.delete(categories);
  await db.delete(user);
  vi.mocked(updateTag).mockClear();
});

async function savedPost(id: number) {
  const post = await db.query.posts.findFirst({
    where: { id },
    with: { categories: { columns: { id: true }, orderBy: { id: "asc" } } },
  });
  return {
    ...post!,
    categoryIds: post!.categories.map((category) => category.id),
  };
}

describe("PATCH /api/posts/[id]", () => {
  it("saves the trimmed fields and the categories of an Invitado's own draft", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const cultura = await saveCategory({ name: "Cultura", slug: "cultura" });
    const cine = await saveCategory({ name: "Cine", slug: "cine" });
    const interior = await saveCategory({ name: "Interior", slug: "interior" });
    const { id } = await savePost({
      authorId: guest.id,
      categoryIds: [cultura.id, cine.id],
    });

    const photo = await saveImage();
    const result = await save(id, {
      title: "  Llueve en Loreto ",
      summary: " Cayeron 80 milímetros. ",
      cover: photo,
      caption: " La plaza, bajo el agua. ",
      body: " Primer párrafo.\n\nSegundo párrafo.\n",
      categoryIds: [cine.id, interior.id],
    });

    expect(result).toBe(204);
    expect(await savedPost(id)).toMatchObject({
      title: "Llueve en Loreto",
      summary: "Cayeron 80 milímetros.",
      coverImageId: photo.id,
      caption: "La plaza, bajo el agua.",
      body: "Primer párrafo.\n\nSegundo párrafo.",
      categoryIds: [cine.id, interior.id],
      hasChanges: false,
      publishedVersionId: null,
    });
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("accepts a draft with everything empty", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const cultura = await saveCategory({ name: "Cultura", slug: "cultura" });
    const { id } = await savePost({
      authorId: guest.id,
      title: "Un título",
      summary: "Una bajada",
      body: "Un texto",
      coverImageId: (await saveImage()).id,
      caption: "Un epígrafe",
      categoryIds: [cultura.id],
    });

    expect(await save(id, empty)).toBe(204);

    expect(await savedPost(id)).toMatchObject({
      title: "",
      summary: "",
      coverImageId: null,
      caption: "",
      body: null,
      categoryIds: [],
    });
  });

  it.each(["2026", "true", '"Entre comillas"', '{"a":1}'])(
    "keeps the text %s as it was typed",
    async (body) => {
      const guest = await logInToRequest("invitado@botica.test", "guest");
      const { id } = await savePost({ authorId: guest.id });

      await save(id, { ...empty, body });

      expect((await savedPost(id)).body).toBe(body);
    },
  );

  it("drops the NUL characters a pasted text can carry, which the database refuses", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const { id } = await savePost({ authorId: guest.id });

    const result = await save(id, {
      ...empty,
      title: "Llueve\u0000 en Loreto",
      summary: "Cayeron\u0000 80 milímetros",
      body: "Primer\u0000 párrafo",
    });

    expect(result).toBe(204);
    expect(await savedPost(id)).toMatchObject({
      title: "Llueve en Loreto",
      summary: "Cayeron 80 milímetros",
      body: "Primer párrafo",
    });
  });

  it("drops half an emoji, which the database refuses, and keeps whole ones", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const { id } = await savePost({ authorId: guest.id });

    const result = await save(id, {
      ...empty,
      title: "Llueve 🌧\ud83d",
      body: "Primer\ud83d párrafo 🌧",
    });

    expect(result).toBe(204);
    expect(await savedPost(id)).toMatchObject({
      title: "Llueve 🌧",
      body: "Primer párrafo 🌧",
    });
  });

  it("accepts each part at its limit", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const { id } = await savePost({ authorId: guest.id });
    const categoryIds = [];
    for (let index = 0; index < 20; index++) {
      const { id: categoryId } = await saveCategory({
        name: `Categoría ${index}`,
        slug: `categoria-${index}`,
      });
      categoryIds.push(categoryId);
    }
    const longest = {
      title: "a".repeat(80),
      summary: "b".repeat(200),
      caption: "d".repeat(300),
      body: "c".repeat(100_000),
      categoryIds,
    };

    expect(await save(id, { ...empty, ...longest })).toBe(204);

    expect(await savedPost(id)).toMatchObject(longest);
  });

  it.each([
    {
      why: "a title over 80 characters",
      input: { title: "a".repeat(81) },
    },
    {
      why: "a summary over 200 characters",
      input: { summary: "a".repeat(201) },
    },
    {
      why: "a caption over 300 characters",
      input: { caption: "a".repeat(301) },
    },
    {
      why: "a cover that is not a photo's ID",
      input: { cover: { id: "1; drop table images" } },
    },
    {
      why: "a text over 100,000 characters",
      input: { body: "a".repeat(100_001) },
    },
    {
      why: "more than 20 categories",
      input: { categoryIds: Array.from({ length: 21 }, (_, i) => i + 1) },
    },
  ])("refuses $why and changes nothing", async ({ input }) => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const { id } = await savePost({ authorId: guest.id, title: "Como estaba" });

    const result = await save(id, { ...empty, ...input });

    expect(result).toBe(400);
    expect((await savedPost(id)).title).toBe("Como estaba");
  });

  it("keeps the rest when a picked category was deleted meanwhile", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const cultura = await saveCategory({ name: "Cultura", slug: "cultura" });
    const gone = await saveCategory({ name: "Cine", slug: "cine" });
    await db.delete(categories).where(eq(categories.id, gone.id));
    const { id } = await savePost({ authorId: guest.id });

    const result = await save(id, {
      ...empty,
      title: "No se pierde",
      categoryIds: [gone.id, cultura.id],
    });

    expect(result).toBe(204);
    expect(await savedPost(id)).toMatchObject({
      title: "No se pierde",
      categoryIds: [cultura.id],
    });
  });

  it("keeps the rest when the photo was deleted meanwhile", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const photo = await saveImage();
    await db.delete(images);
    const { id } = await savePost({ authorId: guest.id });

    const result = await save(id, {
      ...empty,
      title: "No se pierde",
      cover: photo,
    });

    expect(result).toBe(204);
    expect(await savedPost(id)).toMatchObject({
      title: "No se pierde",
      coverImageId: null,
    });
  });

  it("saves no cover for another photo's ID without its file name", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const mine = await saveImage();
    const others = await saveImage({ alt: "De un borrador ajeno" });
    const { id } = await savePost({ authorId: guest.id });

    const result = await save(id, {
      ...empty,
      title: "Contando",
      cover: { ...mine, id: others.id },
    });

    expect(result).toBe(204);
    expect(await savedPost(id)).toMatchObject({
      title: "Contando",
      coverImageId: null,
    });
    expect(await save(id, { ...empty, cover: { id: others.id } })).toBe(400);
  });

  describe("on a published post", () => {
    async function publishedPost() {
      const admin = await logInToRequest("admin@botica.test", "admin");
      const cultura = await saveCategory({ name: "Cultura", slug: "cultura" });
      const cine = await saveCategory({ name: "Cine", slug: "cine" });
      const saved = {
        title: "Publicada",
        summary: "La bajada",
        body: "El texto",
        caption: "El epígrafe",
        categoryIds: [cultura.id, cine.id],
      };
      const cover = await saveImage();
      const { id } = await savePost({
        ...saved,
        coverImageId: cover.id,
        authorId: admin.id,
        state: "published",
      });
      return { id, saved: { ...saved, cover }, cultura, cine };
    }

    it.each([
      ["title", { title: "Otra" }],
      ["summary", { summary: "Otra" }],
      ["text", { body: "Otro" }],
      ["cover", { cover: null }],
      ["caption", { caption: "Otro" }],
      ["categories", { categoryIds: [] }],
    ])(
      "records that it differs when the %s changes, and makes no version",
      async (_part, change) => {
        const { id, saved } = await publishedPost();

        await save(id, { ...saved, ...change });

        expect((await savedPost(id)).hasChanges).toBe(true);
        expect(await db.query.postVersions.findMany()).toMatchObject([
          { title: "Publicada", summary: "La bajada", body: "El texto" },
        ]);
        expect(await db.$count(postVersions)).toBe(1);
        expect(updateTag).not.toHaveBeenCalled();
      },
    );

    it("does not differ when what is saved is what was published", async () => {
      const { id, saved, cultura, cine } = await publishedPost();
      const same = {
        ...saved,
        title: " Publicada ",
        categoryIds: [cine.id, cultura.id],
      };

      await save(id, same);
      expect((await savedPost(id)).hasChanges).toBe(false);

      await save(id, { ...saved, title: "Otra" });
      await save(id, same);
      expect((await savedPost(id)).hasChanges).toBe(false);
    });
  });

  it("lets an Administrador save another writer's post, which keeps its author", async () => {
    const guest = await saveStaff("invitado@botica.test", "guest");
    await logInToRequest("admin@botica.test", "admin");
    const { id } = await savePost({ authorId: guest.id });

    expect(await save(id, { ...empty, title: "Corregida" })).toBe(204);

    expect(await savedPost(id)).toMatchObject({
      title: "Corregida",
      authorId: Number(guest.id),
    });
  });

  it("refuses an Invitado on another writer's post as if it did not exist, and changes nothing", async () => {
    const other = await saveStaff("otra@botica.test", "guest");
    const cultura = await saveCategory({ name: "Cultura", slug: "cultura" });
    const { id } = await savePost({
      authorId: other.id,
      title: "De otra",
      categoryIds: [cultura.id],
    });
    await logInToRequest("invitado@botica.test", "guest");

    const result = await save(id, { ...empty, title: "Mía" });

    expect(result).toBe(404);
    expect(await savedPost(id)).toMatchObject({
      title: "De otra",
      categoryIds: [cultura.id],
    });
  });

  it("refuses a post deleted forever", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    const { id } = await savePost({ authorId: admin.id });
    await db.delete(posts);

    expect(await save(id, { ...empty, title: "Tarde" })).toBe(404);
    expect(await db.$count(posts)).toBe(0);
  });

  it("refuses a post in the Papelera, and changes nothing", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    const { id } = await savePost({
      authorId: admin.id,
      title: "Original",
      trashedAt: new Date(),
    });
    const before = await savedPost(id);

    expect(await save(id, { ...empty, title: "Tarde" })).toBe(404);
    expect(await savedPost(id)).toEqual(before);
  });

  it.each(["abc", "0", "99999999999"])(
    "answers that the post %s does not exist",
    async (id) => {
      await logInToRequest("admin@botica.test", "admin");

      expect(await save(id, empty)).toBe(404);
    },
  );

  it.each(["", "not json", "{}", "null"])(
    "refuses the body %j and changes nothing",
    async (body) => {
      const guest = await logInToRequest("invitado@botica.test", "guest");
      const { id } = await savePost({ authorId: guest.id, title: "Antes" });

      expect(await save(id, body)).toBe(400);

      expect((await savedPost(id)).title).toBe("Antes");
    },
  );

  it("refuses someone who is not logged in, and changes nothing", async () => {
    const guest = await saveStaff("invitado@botica.test", "guest");
    const { id } = await savePost({ authorId: guest.id, title: "Antes" });
    logOutOfRequest();

    expect(await save(id, { ...empty, title: "Ajena" })).toBe(401);

    expect((await savedPost(id)).title).toBe("Antes");
  });

  it.each(["guest", "admin"] as const)(
    "refuses what someone else wrote once another person (%s) has logged in, and changes nothing",
    async (role) => {
      const writer = await saveStaff("autora@botica.test", "guest");
      const { id } = await savePost({ authorId: writer.id, title: "Antes" });
      await logInToRequest("otra@botica.test", role);

      const result = await save(id, {
        ...empty,
        title: "De la autora",
        staffId: Number(writer.id),
      });

      expect(result).toBe(401);
      expect((await savedPost(id)).title).toBe("Antes");
    },
  );

  it.each([
    ["the public site", "http://localhost:3000"],
    ["another site", "https://example.com"],
    ["nowhere it says", null],
  ])(
    "refuses a request sent from %s, and changes nothing",
    async (_where, origin) => {
      const guest = await logInToRequest("invitado@botica.test", "guest");
      const { id } = await savePost({ authorId: guest.id, title: "Antes" });

      expect(await save(id, { ...empty, title: "Ajena" }, { origin })).toBe(
        403,
      );

      expect((await savedPost(id)).title).toBe("Antes");
    },
  );
});
