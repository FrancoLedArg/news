import { updateTag } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import { posts } from "@/lib/db/schema";

import { logInToRequest } from "../../../tests/helpers/nextRequest";
import { readPost, savePost } from "../../../tests/helpers/posts";

import { unpublishPost } from "./unpublishPost";

vi.mock("next/headers", () => import("../../../tests/helpers/nextRequest"));
vi.mock("next/cache", () => ({ updateTag: vi.fn() }));

beforeEach(async () => {
  await db.delete(posts);
  await db.delete(user);
  vi.mocked(updateTag).mockClear();
});

describe("unpublishPost", () => {
  it("makes it a draft with its latest text, and keeps the versions, the address and the first date", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    const firstPublishedAt = new Date("2026-03-02T12:00:00Z");
    const { id } = await savePost({
      authorId: admin.id,
      title: "Cambiada",
      state: "changes",
      published: { title: "Original" },
      slug: "original",
      firstPublishedAt,
    });

    expect(await unpublishPost(id)).toEqual({});

    expect(await readPost(id)).toMatchObject({
      publishedVersionId: null,
      hasChanges: false,
      title: "Cambiada",
      slug: "original",
      firstPublishedAt,
      versions: [{ title: "Original" }],
    });
    expect(vi.mocked(updateTag).mock.calls.flat().sort()).toEqual([
      "categories",
      "posts",
    ]);
  });

  it("refuses a post deleted forever", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    const { id } = await savePost({ authorId: admin.id });
    await db.delete(posts);

    expect(await unpublishPost(id)).toEqual({
      serverError: "La nota ya no existe.",
    });
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("refuses a post in the Papelera, and changes nothing", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    const { id } = await savePost({
      authorId: admin.id,
      title: "Original",
      state: "published",
      trashedAt: new Date(),
    });
    const before = await readPost(id);

    expect(await unpublishPost(id)).toEqual({
      serverError: "La nota ya no existe.",
    });
    expect(await readPost(id)).toEqual(before);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("refuses an Invitado on their own post, which stays published", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const { id } = await savePost({
      authorId: guest.id,
      title: "Original",
      state: "published",
    });
    const before = await readPost(id);

    expect(await unpublishPost(id)).toEqual({
      serverError: "No tiene permiso",
    });
    expect(await readPost(id)).toEqual(before);
    expect(updateTag).not.toHaveBeenCalled();
  });
});
