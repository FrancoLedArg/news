import { randomUUID } from "node:crypto";
import { mkdir, readdir, rm, utimes, writeFile } from "node:fs/promises";
import path from "node:path";
import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";

import { PATCH } from "@/app/api/posts/[id]/route";
import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import { images, posts, postVersions } from "@/lib/db/schema";
import type { PostBody } from "@/lib/validation/postBody";
import { mediaDir } from "@/utils/mediaDir";

import { saveImage } from "../tests/helpers/images";
import { headers, logInToRequest } from "../tests/helpers/nextRequest";
import { photoBody, savePost } from "../tests/helpers/posts";
import { saveStaff } from "../tests/helpers/testAuth";

import { deleteUnusedImages } from "./images";

vi.mock("next/headers", () => import("../tests/helpers/nextRequest"));
vi.mock("next/cache", () => ({ updateTag: vi.fn() }));

const twoDaysAgo = new Date(Date.now() - 2 * 86_400_000);
let authorId: number;

// A published post whose first version is what readers see, and a second one that holds the photo.
async function saveOldVersion(content: {
  coverImageId?: number;
  body?: PostBody;
}) {
  const post = await savePost({ authorId, state: "published" });
  await db.insert(postVersions).values({
    postId: post.id,
    title: "",
    summary: "",
    body: post.body,
    createdById: authorId,
    ...content,
  });
}

// What is left, as rows and as files.
async function left() {
  const rows = await db.query.images.findMany({ columns: { filename: true } });
  return {
    rows: rows.map((row) => row.filename).sort(),
    files: (await readdir(mediaDir)).sort(),
  };
}

const rowsAndFiles = (...filenames: string[]) => ({
  rows: [...filenames].sort(),
  files: [...filenames].sort(),
});

async function saveFile(name: string, modifiedAt = new Date()) {
  const file = path.join(mediaDir, name);
  await writeFile(file, "");
  await utimes(file, modifiedAt, modifiedAt);
}

beforeEach(async () => {
  await db.update(posts).set({ publishedVersionId: null });
  await db.delete(posts);
  await db.delete(images);
  await db.delete(user);
  await rm(mediaDir, { recursive: true, force: true });
  await mkdir(mediaDir, { recursive: true });
  authorId = Number((await saveStaff("admin@botica.test", "admin")).id);
});

describe("deleteUnusedImages", () => {
  it("deletes an old photo nothing uses, row and file, and keeps one uploaded today", async () => {
    await saveImage({ createdAt: twoDaysAgo });
    const today = await saveImage();

    expect(await deleteUnusedImages()).toEqual({ images: 1, files: 1 });
    expect(await left()).toEqual(rowsAndFiles(today.filename));
  });

  it.each<[string, (imageId: number) => Promise<unknown>]>([
    ["a post's cover", (id) => savePost({ authorId, coverImageId: id })],
    [
      "a photo in a post's text",
      (id) => savePost({ authorId, body: photoBody(id) }),
    ],
    [
      "the cover of a post in the Papelera",
      (id) => savePost({ authorId, coverImageId: id, trashedAt: twoDaysAgo }),
    ],
    [
      "a photo in the text of a post in the Papelera",
      (id) =>
        savePost({ authorId, body: photoBody(id), trashedAt: twoDaysAgo }),
    ],
    [
      "the cover only an old version uses",
      (id) => saveOldVersion({ coverImageId: id }),
    ],
    [
      "a photo only in an old version's text",
      (id) => saveOldVersion({ body: photoBody(id) }),
    ],
  ])("keeps %s", async (_, use) => {
    const used = await saveImage({ createdAt: twoDaysAgo });
    await saveImage({ createdAt: twoDaysAgo });
    await use(used.id);

    expect(await deleteUnusedImages()).toEqual({ images: 1, files: 1 });
    expect(await left()).toEqual(rowsAndFiles(used.filename));
  });

  it("keeps a photo as the writing page saves it in a text", async () => {
    const used = await saveImage({ createdAt: twoDaysAgo });
    await saveImage({ createdAt: twoDaysAgo });
    const { id } = await logInToRequest("guest@botica.test");
    const post = await savePost({ authorId: id });
    const sent = new Headers(await headers());
    sent.set("origin", "http://admin.localhost:3000");
    const { status } = await PATCH(
      new Request(`http://admin.localhost:3000/api/posts/${post.id}`, {
        method: "PATCH",
        headers: sent,
        body: JSON.stringify({
          staffId: Number(id),
          title: "",
          summary: "",
          cover: null,
          caption: "",
          body: {
            root: {
              type: "root",
              children: [{ type: "photo", image: used, caption: "" }],
            },
          },
          categoryIds: [],
        }),
      }),
      { params: Promise.resolve({ id: String(post.id) }) },
    );
    expect(status).toBe(204);

    expect(await deleteUnusedImages()).toEqual({ images: 1, files: 1 });
    expect(await left()).toEqual(rowsAndFiles(used.filename));
  });

  it("is not stopped by a post without a cover nor by a Foto card without a photo", async () => {
    await saveImage({ createdAt: twoDaysAgo });
    await savePost({ authorId, state: "published", body: photoBody(null) });

    expect(await deleteUnusedImages()).toEqual({ images: 1, files: 1 });
    expect(await left()).toEqual(rowsAndFiles());
  });

  it("deletes an old photo file with no row, and nothing else in the folder", async () => {
    const saved = await saveImage();
    const recent = `${randomUUID()}.webp`;
    const folder = `${randomUUID()}.webp`;
    await saveFile(`${randomUUID()}.webp`, twoDaysAgo);
    await saveFile(recent);
    await saveFile("notas.txt", twoDaysAgo);
    await mkdir(path.join(mediaDir, folder));
    await utimes(path.join(mediaDir, folder), twoDaysAgo, twoDaysAgo);

    expect(await deleteUnusedImages()).toEqual({ images: 0, files: 1 });
    expect(await left()).toEqual({
      rows: [saved.filename],
      files: [saved.filename, recent, folder, "notas.txt"].sort(),
    });
  });

  it("deletes more old images than one statement takes parameters", async () => {
    const saved = await saveImage();
    for (let batch = 0; batch < 7; batch++) {
      await db.insert(images).values(
        Array.from({ length: 10_000 }, () => ({
          filename: randomUUID(),
          alt: "",
          width: 1,
          height: 1,
          createdAt: twoDaysAgo,
        })),
      );
    }

    expect(await deleteUnusedImages()).toEqual({ images: 70_000, files: 0 });
    expect(await left()).toEqual(rowsAndFiles(saved.filename));
  });

  it("refuses a folder that holds none of the database's photos", async () => {
    const saved = await saveImage({ createdAt: twoDaysAgo });
    const stray = `${randomUUID()}.webp`;
    await rm(path.join(mediaDir, saved.filename));
    await saveFile(stray, twoDaysAgo);

    await expect(deleteUnusedImages()).rejects.toThrow("Nothing was deleted");
    expect(await left()).toEqual({ rows: [saved.filename], files: [stray] });

    await db.delete(images);
    await expect(deleteUnusedImages()).rejects.toThrow("Nothing was deleted");
    expect(await left()).toEqual({ rows: [], files: [stray] });
  });

  it("refuses a folder with more old files of others than photos of the database", async () => {
    const used = await saveImage({ createdAt: twoDaysAgo });
    const unused = await saveImage({ createdAt: twoDaysAgo });
    await savePost({ authorId, coverImageId: used.id });
    const strays = [1, 2, 3].map(() => `${randomUUID()}.webp`);
    for (const stray of strays) await saveFile(stray, twoDaysAgo);

    await expect(deleteUnusedImages()).rejects.toThrow("Nothing was deleted");
    expect(await left()).toEqual({
      rows: [used.filename, unused.filename].sort(),
      files: [used.filename, unused.filename, ...strays].sort(),
    });
  });

  it("refuses a folder that does not exist", async () => {
    await saveImage({ createdAt: twoDaysAgo });
    await rm(mediaDir, { recursive: true });

    await expect(deleteUnusedImages()).rejects.toThrow("ENOENT");
    expect(await db.$count(images)).toBe(1);
  });

  it("deletes nothing when a text is stored as a JSON string", async () => {
    const used = await saveImage({ createdAt: twoDaysAgo });
    const unused = await saveImage({ createdAt: twoDaysAgo });
    await savePost({ authorId });
    await db.update(posts).set({
      body: sql`to_jsonb(${JSON.stringify(photoBody(used.id))}::text)`,
    });

    await expect(deleteUnusedImages()).rejects.toMatchObject({
      cause: { message: expect.stringContaining("jsonpath") },
    });
    expect(await left()).toEqual(rowsAndFiles(used.filename, unused.filename));
  });

  it("keeps a photo saved while it waits", async () => {
    const image = await saveImage({ createdAt: twoDaysAgo });
    const { id } = await savePost({ authorId });
    let finishSaving = () => {};
    const isCleanUpWaiting = new Promise<void>((resolve) => {
      finishSaving = resolve;
    });
    // A failure would otherwise leave the transaction open, and every later test waiting on it.
    onTestFinished(() => finishSaving());
    let cleaning: ReturnType<typeof deleteUnusedImages> | undefined;
    const saving = db.transaction(async (tx) => {
      await tx
        .select({ id: images.id })
        .from(images)
        .where(eq(images.id, image.id))
        .for("key share");
      await tx
        .update(posts)
        .set({ body: photoBody(image.id) })
        .where(eq(posts.id, id));
      cleaning = deleteUnusedImages();
      await isCleanUpWaiting;
    });

    await expect
      .poll(async () => {
        const waiting = await db
          .select({ pid: sql<number>`pid` })
          .from(sql`pg_stat_activity`)
          .where(
            sql`datname = current_database() and wait_event_type = 'Lock'`,
          );
        return waiting.length;
      })
      .toBe(1);
    finishSaving();
    await saving;

    expect(await cleaning).toEqual({ images: 0, files: 0 });
    expect(await left()).toEqual(rowsAndFiles(image.filename));
  });
});
