import { eq, sql } from "drizzle-orm";
import { updateTag } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { deleteCategory } from "@/actions/categories/deleteCategory";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import { categories, images, posts, postVersions } from "@/lib/db/schema";
import { emptyBody } from "@/lib/validation/postBody";

import { saveCategory } from "../../../../../tests/helpers/categories";
import { saveImage } from "../../../../../tests/helpers/images";
import {
  headers,
  logInToRequest,
  logOutOfRequest,
} from "../../../../../tests/helpers/nextRequest";
import {
  photoBody,
  savePost,
  textBody,
} from "../../../../../tests/helpers/posts";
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
  body: emptyBody,
  categoryIds: [],
};

async function send(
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
  return PATCH(request, { params: Promise.resolve({ id: String(id) }) });
}

async function save(...sent: Parameters<typeof send>) {
  return (await send(...sent)).status;
}

// Until this many queries are stopped by a lock another one holds.
async function waiting(count: number) {
  await vi.waitFor(async () => {
    const { rows } = await db.execute<{ pid: number }>(
      sql`select pid from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`,
    );
    expect(rows).toHaveLength(count);
  });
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
      body: textBody("Primer párrafo.", "Segundo párrafo."),
      categoryIds: [cine.id, interior.id],
    });

    expect(result).toBe(204);
    expect(await savedPost(id)).toMatchObject({
      title: "Llueve en Loreto",
      summary: "Cayeron 80 milímetros.",
      coverImageId: photo.id,
      caption: "La plaza, bajo el agua.",
      body: textBody("Primer párrafo.", "Segundo párrafo."),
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
      body: textBody("Un texto"),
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
      body: emptyBody,
      categoryIds: [],
    });
  });

  // A link and a list, as the editor writes them: without what Lexical has as default.
  const written = {
    root: {
      type: "root",
      children: [
        {
          type: "paragraph",
          children: [
            { type: "text", text: "Lea " },
            { type: "text", text: "todo", format: 3 },
            { type: "linebreak" },
            {
              type: "link",
              url: "https://ñandú.test",
              rel: "noreferrer",
              children: [{ type: "text", text: "aquí" }],
            },
          ],
        },
        {
          type: "heading",
          tag: "h2",
          children: [{ type: "text", text: "Los barrios" }],
        },
        {
          type: "list",
          children: [
            { type: "listitem", children: [{ type: "text", text: "Uno" }] },
            {
              type: "listitem",
              value: 2,
              children: [{ type: "text", text: "Dos" }],
            },
          ],
        },
      ],
    },
  };

  it("keeps the formats, links and lists of the text, and nothing the site doesn't show", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const { id } = await savePost({ authorId: guest.id });

    expect(await save(id, { ...empty, body: written })).toBe(204);

    expect((await savedPost(id)).body).toEqual({
      root: {
        type: "root",
        children: [
          {
            type: "paragraph",
            children: [
              { type: "text", text: "Lea ", format: 0 },
              { type: "text", text: "todo", format: 3 },
              { type: "linebreak" },
              {
                type: "link",
                url: "https://xn--and-6ma2c.test/",
                children: [{ type: "text", text: "aquí", format: 0 }],
              },
            ],
          },
          {
            type: "heading",
            tag: "h2",
            children: [{ type: "text", text: "Los barrios", format: 0 }],
          },
          {
            type: "list",
            listType: "number",
            start: 1,
            children: [
              {
                type: "listitem",
                value: 1,
                children: [{ type: "text", text: "Uno", format: 0 }],
              },
              {
                type: "listitem",
                value: 2,
                children: [{ type: "text", text: "Dos", format: 0 }],
              },
            ],
          },
        ],
      },
    });
  });

  const bodyOf = (...children: unknown[]) => ({
    root: { type: "root", children },
  });
  const linkTo = (url: string) =>
    bodyOf({
      type: "paragraph",
      children: [
        { type: "link", url, children: [{ type: "text", text: "aquí" }] },
      ],
    });

  it.each([
    ["a node that is not ours", bodyOf({ type: "image", src: "/x.png" })],
    [
      "a node that is not ours inside a paragraph",
      bodyOf({ type: "paragraph", children: [{ type: "image" }] }),
    ],
    ["a main title", bodyOf({ type: "heading", tag: "h1", children: [] })],
    [
      "underlined text",
      bodyOf({
        type: "paragraph",
        children: [{ type: "text", text: "a", format: 8 }],
      }),
    ],
    ["a javascript: link", linkTo("javascript:alert(1)")],
    ["a javascript: link in disguise", linkTo("java\nscript:alert(1)")],
    ["a mailto: link", linkTo("mailto:a@botica.test")],
    ["a link with no site", linkTo("/nota")],
    ["a link with a space in its site", linkTo("https://a b.test")],
    [
      "a link that hides its site behind a user",
      linkTo("https://clarin.com@evil.com"),
    ],
    [
      "a card inside a paragraph",
      bodyOf({ type: "paragraph", children: [{ type: "question" }] }),
    ],
    [
      "a card whose field is not a text",
      bodyOf({ type: "question", text: { a: 1 } }),
    ],
    ["a text with not even a paragraph", bodyOf()],
    ["a plain string", "Un texto"],
    ["no text at all", null],
  ])("refuses %s and changes nothing", async (_what, body) => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const { id } = await savePost({
      authorId: guest.id,
      body: textBody("Como estaba"),
    });

    expect(await save(id, { ...empty, body })).toBe(400);

    expect((await savedPost(id)).body).toEqual(textBody("Como estaba"));
  });

  it.each([
    ["https://aguas.test/a\u0000b", "https://aguas.test/a%00b"],
    ["https://aguas.test/a\ud83db", "https://aguas.test/a%EF%BF%BDb"],
    [
      "http://www.aguasdesantiago.com.ar:8080/año?q=1#x",
      "http://www.aguasdesantiago.com.ar:8080/a%C3%B1o?q=1#x",
    ],
  ])("stores the link %j as every browser reads it", async (url, stored) => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const { id } = await savePost({ authorId: guest.id });

    expect(await save(id, { ...empty, body: linkTo(url) })).toBe(204);

    expect((await savedPost(id)).body).toMatchObject(linkTo(stored));
  });

  it("saves the cards flat, and an incomplete one too", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const { id } = await savePost({ authorId: guest.id });

    // As the editor writes them: what is empty is left out.
    const written = bodyOf(
      { type: "quote-card", text: "El caño es viejo.", author: "Jefe de obra" },
      { type: "question", text: "¿Cuándo vuelve el agua?" },
      { type: "embed", url: "https://youtu.be/Xb3c8kQ" },
      { type: "quote-card", text: "Sin autor" },
      { type: "question" },
      { type: "embed" },
      { type: "embed", url: "https://www.tiktok.com/@municipio/video/731" },
      { type: "embed", url: "javascript:alert(1)", $: { more: 1 } },
    );
    expect(await save(id, { ...empty, body: written })).toBe(204);

    expect((await savedPost(id)).body).toEqual(
      bodyOf(
        {
          type: "quote-card",
          text: "El caño es viejo.",
          author: "Jefe de obra",
        },
        { type: "question", text: "¿Cuándo vuelve el agua?" },
        { type: "embed", url: "https://youtu.be/Xb3c8kQ" },
        { type: "quote-card", text: "Sin autor", author: "" },
        { type: "question", text: "" },
        { type: "embed", url: "" },
        { type: "embed", url: "https://www.tiktok.com/@municipio/video/731" },
        { type: "embed", url: "javascript:alert(1)" },
      ),
    );
  });

  it("stores a video's link as every browser reads it, without what the database refuses", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const { id } = await savePost({ authorId: guest.id });

    const written = bodyOf(
      { type: "embed", url: " HTTPS://WWW.YouTube.com/watch?v=ñ\u0000 " },
      { type: "embed", url: "http://youtu.be/Xb3c8kQ" },
      { type: "embed", url: "facebook.com/municipio/posts/731" },
      { type: "question", text: "¿Llueve\u0000 \ud83d?" },
    );
    expect(await save(id, { ...empty, body: written })).toBe(204);

    expect((await savedPost(id)).body).toEqual(
      bodyOf(
        { type: "embed", url: "https://www.youtube.com/watch?v=%C3%B1" },
        { type: "embed", url: "https://youtu.be/Xb3c8kQ" },
        { type: "embed", url: "https://facebook.com/municipio/posts/731" },
        { type: "question", text: "¿Llueve ?" },
      ),
    );
  });

  describe("with photos in the text", () => {
    it("stores each photo by its ID, with its caption, also a card without one", async () => {
      const guest = await logInToRequest("invitado@botica.test", "guest");
      const { id } = await savePost({ authorId: guest.id });
      const first = await saveImage({ alt: "La zanja" });
      const second = await saveImage();

      const written = bodyOf(
        { type: "photo", image: first, caption: "La cuadrilla, el martes." },
        { type: "photo", image: second },
        { type: "photo", image: first },
        { type: "photo", caption: "Sin foto" },
      );
      expect(await save(id, { ...empty, body: written })).toBe(204);

      expect((await savedPost(id)).body).toEqual(
        bodyOf(
          {
            type: "photo",
            imageId: first.id,
            caption: "La cuadrilla, el martes.",
          },
          { type: "photo", imageId: second.id, caption: "" },
          { type: "photo", imageId: first.id, caption: "" },
          { type: "photo", imageId: null, caption: "Sin foto" },
        ),
      );
    });

    it("refuses a photo that does not exist or comes without its own file name, says which, and saves the rest", async () => {
      const guest = await logInToRequest("invitado@botica.test", "guest");
      const { id } = await savePost({ authorId: guest.id });
      const mine = await saveImage();
      const others = await saveImage({ alt: "De un borrador ajeno" });
      const gone = await saveImage();
      await db.delete(images).where(eq(images.id, gone.id));

      const response = await send(id, {
        ...empty,
        title: "No se pierde",
        body: bodyOf(
          { type: "photo", image: gone, caption: "La plaza" },
          { type: "photo", image: { ...mine, id: others.id } },
          { type: "photo", image: mine },
          { type: "question", text: "¿Y el agua?" },
        ),
      });

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        refusedPhotos: [gone.id, others.id],
      });
      expect(await savedPost(id)).toMatchObject({
        title: "No se pierde",
        body: bodyOf(
          { type: "photo", imageId: null, caption: "La plaza" },
          { type: "photo", imageId: null, caption: "" },
          { type: "photo", imageId: mine.id, caption: "" },
          { type: "question", text: "¿Y el agua?" },
        ),
      });
    });

    it("refuses a photo that names only an ID, and changes nothing", async () => {
      const guest = await logInToRequest("invitado@botica.test", "guest");
      const { id } = await savePost({ authorId: guest.id, title: "Antes" });
      const others = await saveImage();

      const body = bodyOf({ type: "photo", image: { id: others.id } });
      expect(await save(id, { ...empty, body })).toBe(400);

      expect((await savedPost(id)).title).toBe("Antes");
    });

    it("takes a caption of up to 300 characters, as the cover's", async () => {
      const guest = await logInToRequest("invitado@botica.test", "guest");
      const { id } = await savePost({ authorId: guest.id });
      const image = await saveImage();
      const captioned = (length: number) => ({
        ...empty,
        body: bodyOf({ type: "photo", image, caption: "a".repeat(length) }),
      });

      expect(await save(id, captioned(300))).toBe(204);
      expect(await save(id, captioned(301))).toBe(400);
    });

    it("counts the captions among the text's characters", async () => {
      const guest = await logInToRequest("invitado@botica.test", "guest");
      const { id } = await savePost({ authorId: guest.id });
      const captioned = (length: number) =>
        bodyOf(
          { type: "question", text: "a".repeat(99_800) },
          { type: "photo", caption: "a".repeat(length) },
        );

      expect(await save(id, { ...empty, body: captioned(200) })).toBe(204);
      expect(await save(id, { ...empty, body: captioned(201) })).toBe(400);
    });

    it("differs from what is published only when a photo or its caption changes", async () => {
      const admin = await logInToRequest("admin@botica.test", "admin");
      const image = await saveImage();
      const other = await saveImage();
      const { id } = await savePost({
        authorId: admin.id,
        body: photoBody(image.id, "Uno"),
        state: "published",
      });
      const hasChangesWith = async (card: object) => {
        await save(id, { ...empty, body: bodyOf({ type: "photo", ...card }) });
        return (await savedPost(id)).hasChanges;
      };

      expect(await hasChangesWith({ image, caption: "Uno" })).toBe(false);
      expect(await hasChangesWith({ image, caption: "Dos" })).toBe(true);
      expect(await hasChangesWith({ image: other, caption: "Uno" })).toBe(true);
    });
  });

  it("refuses a huge text of unknown nodes at once", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const { id } = await savePost({ authorId: guest.id });
    const children = Array.from({ length: 3_000_000 }, () => 0);
    const start = performance.now();

    const result = await save(id, {
      ...empty,
      body: bodyOf({ type: "paragraph", children }),
    });

    expect(result).toBe(400);
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it("counts only the characters staff see, up to 100,000", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const { id } = await savePost({ authorId: guest.id });
    const link = {
      type: "link",
      url: `https://botica.test/${"u".repeat(5000)}`,
      children: [{ type: "text", text: "a".repeat(50_000) }],
    };
    const list = (length: number) => ({
      type: "list",
      children: [
        {
          type: "listitem",
          children: [{ type: "text", text: "a".repeat(length) }],
        },
      ],
    });
    const paragraph = { type: "paragraph", children: [link] };

    const atLimit = bodyOf(paragraph, list(50_000));
    expect(await save(id, { ...empty, body: atLimit })).toBe(204);
    const overLimit = bodyOf(paragraph, list(50_001));
    expect(await save(id, { ...empty, body: overLimit })).toBe(400);
  });

  it("counts the fields of the cards too", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const { id } = await savePost({ authorId: guest.id });
    const cards = (length: number) =>
      bodyOf(
        {
          type: "quote-card",
          text: "a".repeat(25_000),
          author: "a".repeat(25_000),
        },
        { type: "question", text: "a".repeat(25_000) },
        { type: "embed", url: "a".repeat(length) },
      );

    expect(await save(id, { ...empty, body: cards(25_000) })).toBe(204);
    expect(await save(id, { ...empty, body: cards(25_001) })).toBe(400);
  });

  it("refuses a text whose JSON is over a million characters", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const { id } = await savePost({ authorId: guest.id });
    const paragraphs = Array.from({ length: 40_000 }, () => ({
      type: "paragraph",
      children: [],
    }));

    const result = await save(id, { ...empty, body: bodyOf(...paragraphs) });

    expect(result).toBe(400);
  });

  it("drops the NUL characters a pasted text can carry, which the database refuses", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const { id } = await savePost({ authorId: guest.id });

    const result = await save(id, {
      ...empty,
      title: "Llueve\u0000 en Loreto",
      summary: "Cayeron\u0000 80 milímetros",
      body: textBody("Primer\u0000 párrafo"),
    });

    expect(result).toBe(204);
    expect(await savedPost(id)).toMatchObject({
      title: "Llueve en Loreto",
      summary: "Cayeron 80 milímetros",
      body: textBody("Primer párrafo"),
    });
  });

  it("drops half an emoji, which the database refuses, and keeps whole ones", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const { id } = await savePost({ authorId: guest.id });

    const result = await save(id, {
      ...empty,
      title: "Llueve 🌧\ud83d",
      body: textBody("Primer\ud83d párrafo 🌧"),
    });

    expect(result).toBe(204);
    expect(await savedPost(id)).toMatchObject({
      title: "Llueve 🌧",
      body: textBody("Primer párrafo 🌧"),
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
      body: textBody("c".repeat(100_000)),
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

    const response = await send(id, {
      ...empty,
      title: "No se pierde",
      categoryIds: [gone.id, cultura.id],
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ categoryIds: [cultura.id] });
    expect(await savedPost(id)).toMatchObject({
      title: "No se pierde",
      categoryIds: [cultura.id],
    });
  });

  // As "Pasar y eliminar" does it.
  async function passPosts(fromId: number, toId: number) {
    expect(await deleteCategory(fromId, { moveToId: toId })).toEqual({});
  }

  it("keeps the category that took a deleted one's place, which the open form doesn't know about, and answers with them", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    const cultura = await saveCategory({ name: "Cultura", slug: "cultura" });
    const futbol = await saveCategory({ name: "Fútbol", slug: "futbol" });
    const deportes = await saveCategory({ name: "Deportes", slug: "deportes" });
    const { id } = await savePost({
      authorId: admin.id,
      title: "Final",
      categoryIds: [futbol.id],
      state: "published",
    });
    await passPosts(futbol.id, deportes.id);
    const final = { ...empty, title: "Final" };

    const response = await send(id, { ...final, categoryIds: [futbol.id] });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ categoryIds: [deportes.id] });
    expect(await savedPost(id)).toMatchObject({
      categoryIds: [deportes.id],
      hasChanges: false,
    });

    await save(id, { ...final, categoryIds: [cultura.id, futbol.id] });
    expect(await savedPost(id)).toMatchObject({
      categoryIds: [cultura.id, deportes.id],
      hasChanges: true,
    });
  });

  // The post had these when the form was opened; then each deletion passed its posts on.
  it.each([
    {
      does: "keeps the one that took its place when the person keeps the deleted one",
      had: ["futbol"],
      passes: [["futbol", "deportes"]],
      sends: ["futbol"],
      stays: ["deportes"],
    },
    {
      does: "never loses one the post already had, which took the deleted one's place",
      had: ["futbol", "deportes", "cultura"],
      passes: [["futbol", "deportes"]],
      sends: ["futbol", "cultura"],
      stays: ["deportes", "cultura"],
    },
    {
      does: "never brings back one the person removed",
      had: ["futbol", "deportes", "cultura"],
      passes: [["futbol", "deportes"]],
      sends: ["futbol"],
      stays: ["deportes"],
    },
    {
      does: "stays without the one that took its place when the person removes the deleted one",
      had: ["futbol", "cultura"],
      passes: [["futbol", "deportes"]],
      sends: ["cultura"],
      stays: ["cultura"],
    },
    {
      does: "adds the one in the place of a category picked and not saved yet",
      had: ["cultura"],
      passes: [["futbol", "deportes"]],
      sends: ["cultura", "futbol"],
      stays: ["deportes", "cultura"],
    },
    {
      does: "removes all when the person removes all",
      had: ["futbol", "deportes"],
      passes: [["futbol", "deportes"]],
      sends: [],
      stays: [],
    },
    {
      does: "follows two deletions in a row",
      had: ["futbol"],
      passes: [
        ["futbol", "deportes"],
        ["deportes", "interior"],
      ],
      sends: ["futbol"],
      stays: ["interior"],
    },
    {
      does: "keeps nothing for an ID that never was",
      had: ["cultura"],
      passes: [["futbol", "deportes"]],
      sends: ["never"],
      stays: [],
    },
  ])("$does", async ({ had, passes, sends, stays }) => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    const ids: Record<string, number> = { never: 2147483647 };
    for (const slug of ["futbol", "deportes", "cultura", "interior"]) {
      ids[slug] = (await saveCategory({ name: slug, slug })).id;
    }
    const idsOf = (slugs: string[]) => slugs.map((slug) => ids[slug]!);
    const { id } = await savePost({
      authorId: admin.id,
      categoryIds: idsOf(had),
    });
    for (const [from, to] of passes) await passPosts(ids[from!]!, ids[to!]!);

    const response = await send(id, {
      ...empty,
      categoryIds: idsOf(sends),
    });

    const isAnswered = sends.some((slug) => !stays.includes(slug));
    expect(await response.text()).toBe(
      isAnswered ? JSON.stringify({ categoryIds: idsOf(stays) }) : "",
    );
    expect((await savedPost(id)).categoryIds).toEqual(idsOf(stays));
  });

  it.each([
    { does: "swaps one for another", removesDeleted: false },
    { does: "removes the deleted one and adds another", removesDeleted: true },
  ])(
    "takes all the person picked when a post of 20, one deleted, $does",
    async ({ removesDeleted }) => {
      const admin = await logInToRequest("admin@botica.test", "admin");
      const ids: number[] = [];
      for (let index = 0; index < 22; index++) {
        const name = `Categoría ${index}`;
        ids.push((await saveCategory({ name, slug: `c${index}` })).id);
      }
      const [deleted, swapped, ...others] = ids.slice(0, 20);
      const [added, chosen] = ids.slice(20);
      const { id } = await savePost({
        authorId: admin.id,
        categoryIds: ids.slice(0, 20),
      });
      await passPosts(deleted!, chosen!);

      await save(id, {
        ...empty,
        categoryIds: removesDeleted
          ? [swapped, ...others, added]
          : [deleted, ...others, added],
      });

      expect((await savedPost(id)).categoryIds).toEqual(
        removesDeleted
          ? [swapped, ...others, added]
          : [...others, added, chosen],
      );
    },
  );

  it("waits for a deletion half way, and keeps the category the post is passed to", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    const futbol = await saveCategory({ name: "Fútbol", slug: "futbol" });
    const deportes = await saveCategory({ name: "Deportes", slug: "deportes" });
    const { id } = await savePost({
      authorId: admin.id,
      categoryIds: [futbol.id],
    });
    let deleting: ReturnType<typeof deleteCategory> | undefined;
    let saving: Promise<number> | undefined;
    await db.transaction(async (tx) => {
      // Held, so the delete stops half way.
      await tx
        .select({ id: categories.id })
        .from(categories)
        .where(eq(categories.id, deportes.id))
        .for("update");
      deleting = deleteCategory(futbol.id, { moveToId: deportes.id });
      await waiting(1);
      saving = save(id, {
        ...empty,
        title: "Final",
        categoryIds: [futbol.id],
      });
      await waiting(2);
    });

    expect(await deleting).toEqual({});
    expect(await saving).toBe(200);
    expect(await savedPost(id)).toMatchObject({
      title: "Final",
      categoryIds: [deportes.id],
    });
  });

  it("keeps the rest when the photo was deleted meanwhile, and says there is no cover", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const photo = await saveImage();
    await db.delete(images);
    const { id } = await savePost({ authorId: guest.id });

    const response = await send(id, {
      ...empty,
      title: "No se pierde",
      cover: photo,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ cover: null });
    expect(await savedPost(id)).toMatchObject({
      title: "No se pierde",
      coverImageId: null,
    });
  });

  it.each([
    { sent: "one that is gone", isGone: true },
    { sent: "another photo's ID without its file name", isGone: false },
  ])(
    "keeps the post's cover when the one sent is $sent, and says which it has",
    async ({ isGone }) => {
      const guest = await logInToRequest("invitado@botica.test", "guest");
      const before = await saveImage();
      const stored = await saveImage({ alt: "La de ahora" });
      const others = await saveImage({ alt: "De un borrador ajeno" });
      const { id } = await savePost({
        authorId: guest.id,
        coverImageId: stored.id,
      });
      if (isGone) await db.delete(images).where(eq(images.id, before.id));

      const response = await send(id, {
        ...empty,
        title: "No se pierde",
        cover: isGone ? before : { ...before, id: others.id },
      });

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ cover: stored });
      expect(await savedPost(id)).toMatchObject({
        title: "No se pierde",
        coverImageId: stored.id,
      });
    },
  );

  it("leaves no cover when the one refused is the one the post has", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const stored = await saveImage();
    const other = await saveImage();
    const { id } = await savePost({
      authorId: guest.id,
      coverImageId: stored.id,
    });

    const response = await send(id, {
      ...empty,
      cover: { ...stored, filename: other.filename },
    });

    expect(await response.json()).toEqual({ cover: null });
    expect((await savedPost(id)).coverImageId).toBeNull();
  });

  it("refuses a photo of the text deleted while the save waits for it", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const image = await saveImage();
    const { id } = await savePost({ authorId: guest.id });

    let saving: ReturnType<typeof send> | undefined;
    await db.transaction(async (tx) => {
      // As the clean-up holds it while it deletes it.
      await tx
        .select({ id: images.id })
        .from(images)
        .where(eq(images.id, image.id))
        .for("update");
      saving = send(id, {
        ...empty,
        body: { root: { type: "root", children: [{ type: "photo", image }] } },
      });
      await waiting(1);
      await tx.delete(images).where(eq(images.id, image.id));
    });

    const response = await saving!;
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ refusedPhotos: [image.id] });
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

    expect(result).toBe(200);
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
        body: textBody("El texto"),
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
      const sent = { ...saved, cover };
      return { id, saved: sent, cultura, cine };
    }

    it.each([
      ["title", { title: "Otra" }],
      ["summary", { summary: "Otra" }],
      ["text", { body: textBody("Otro") }],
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
          {
            title: "Publicada",
            summary: "La bajada",
            body: textBody("El texto"),
          },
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
