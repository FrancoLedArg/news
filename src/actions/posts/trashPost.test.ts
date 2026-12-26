import { refresh, updateTag } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import { posts } from "@/lib/db/schema";

import { logInToRequest } from "../../../tests/helpers/nextRequest";
import { readPost, savePost } from "../../../tests/helpers/posts";
import { saveStaff } from "../../../tests/helpers/testAuth";

import { trashPost } from "./trashPost";

vi.mock("next/headers", () => import("../../../tests/helpers/nextRequest"));
vi.mock("next/cache", () => ({ refresh: vi.fn(), updateTag: vi.fn() }));

beforeEach(async () => {
  await db.delete(posts);
  await db.delete(user);
  vi.clearAllMocks();
});

describe("trashPost", () => {
  it("lets an Administrador trash anyone's published post, which keeps everything else", async () => {
    await logInToRequest("admin@botica.test", "admin");
    const guest = await saveStaff("invitado@botica.test", "guest");
    const { id } = await savePost({
      authorId: guest.id,
      title: "Original",
      state: "changes",
    });
    const before = await readPost(id);

    expect(await trashPost(id)).toEqual({});

    const after = await readPost(id);
    expect(after.trashedAt).toBeInstanceOf(Date);
    expect(after).toEqual({
      ...before,
      trashedAt: after.trashedAt,
      updatedAt: after.updatedAt,
    });
    expect(vi.mocked(updateTag).mock.calls.flat().sort()).toEqual([
      "categories",
      "posts",
    ]);
  });

  it("lets an Invitado trash their own draft", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const { id } = await savePost({ authorId: guest.id });

    expect(await trashPost(id)).toEqual({});

    expect((await readPost(id)).trashedAt).toBeInstanceOf(Date);
    expect(refresh).toHaveBeenCalledOnce();
    expect(updateTag).not.toHaveBeenCalled();
  });

  it.each(["published", "changes"] as const)(
    "refuses an Invitado on their own post when it is %s",
    async (state) => {
      const guest = await logInToRequest("invitado@botica.test", "guest");
      const { id } = await savePost({
        authorId: guest.id,
        title: "Original",
        state,
      });
      const before = await readPost(id);

      expect(await trashPost(id)).toEqual({
        serverError: "La nota ya no existe o ya está publicada.",
      });
      expect(await readPost(id)).toEqual(before);
      expect(updateTag).not.toHaveBeenCalled();
    },
  );

  it("answers an Invitado the same on another writer's draft", async () => {
    await logInToRequest("invitado@botica.test", "guest");
    const other = await saveStaff("invitada@botica.test", "guest");
    const { id } = await savePost({ authorId: other.id });
    const before = await readPost(id);

    expect(await trashPost(id)).toEqual({
      serverError: "La nota ya no existe o ya está publicada.",
    });
    expect(await readPost(id)).toEqual(before);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("refuses a post already in the Papelera, which keeps its date", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    const trashedAt = new Date("2026-03-02T12:00:00Z");
    const { id } = await savePost({ authorId: admin.id, trashedAt });

    expect(await trashPost(id)).toEqual({
      serverError: "La nota ya no existe.",
    });
    expect((await readPost(id)).trashedAt).toEqual(trashedAt);
    expect(updateTag).not.toHaveBeenCalled();
  });
});
