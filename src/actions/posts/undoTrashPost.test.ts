import { updateTag } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import { posts } from "@/lib/db/schema";

import { logInToRequest } from "../../../tests/helpers/nextRequest";
import { readPost, savePost } from "../../../tests/helpers/posts";
import { saveStaff } from "../../../tests/helpers/testAuth";

import { undoTrashPost } from "./undoTrashPost";

vi.mock("next/headers", () => import("../../../tests/helpers/nextRequest"));
vi.mock("next/cache", () => ({ updateTag: vi.fn() }));

const trashedAt = new Date("2026-03-02T12:00:00Z");
const refusal = {
  serverError: "Lo seleccionado ya no está en la Papelera.",
};

beforeEach(async () => {
  await db.delete(posts);
  await db.delete(user);
  vi.mocked(updateTag).mockClear();
});

describe("undoTrashPost", () => {
  it("puts a published post back as it was, for an Administrador", async () => {
    await logInToRequest("admin@botica.test", "admin");
    const guest = await saveStaff("invitado@botica.test", "guest");
    const { id } = await savePost({
      authorId: guest.id,
      title: "Original",
      state: "changes",
      trashedAt,
    });
    const before = await readPost(id);

    expect(await undoTrashPost(id)).toEqual({});

    const after = await readPost(id);
    expect(after).toEqual({
      ...before,
      trashedAt: null,
      updatedAt: after.updatedAt,
    });
    expect(vi.mocked(updateTag).mock.calls.flat().sort()).toEqual([
      "categories",
      "posts",
    ]);
  });

  it("puts an Invitado's own draft back", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const { id } = await savePost({ authorId: guest.id, trashedAt });

    expect(await undoTrashPost(id)).toEqual({});

    expect((await readPost(id)).trashedAt).toBeNull();
    expect(vi.mocked(updateTag).mock.calls).toEqual([["posts"]]);
  });

  it("never lets an Invitado put their published post back on the site", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const { id } = await savePost({
      authorId: guest.id,
      title: "Original",
      state: "published",
      trashedAt,
    });

    expect(await undoTrashPost(id)).toEqual({
      serverError: "Solo un Administrador puede volver a publicar una nota.",
    });
    expect((await readPost(id)).trashedAt).toEqual(trashedAt);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("refuses a post that already left the Papelera", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    const { id } = await savePost({ authorId: admin.id });
    const before = await readPost(id);

    expect(await undoTrashPost(id)).toEqual(refusal);
    expect(await readPost(id)).toEqual(before);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("refuses an Invitado on another writer's post, and a post deleted forever", async () => {
    await logInToRequest("invitado@botica.test", "guest");
    const other = await saveStaff("invitada@botica.test", "guest");
    const { id } = await savePost({ authorId: other.id, trashedAt });

    expect(await undoTrashPost(id)).toEqual(refusal);
    expect((await readPost(id)).trashedAt).toEqual(trashedAt);

    await db.delete(posts);
    expect(await undoTrashPost(id)).toEqual(refusal);
    expect(updateTag).not.toHaveBeenCalled();
  });
});
