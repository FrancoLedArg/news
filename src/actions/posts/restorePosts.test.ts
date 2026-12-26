import { refresh, updateTag } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import { posts } from "@/lib/db/schema";

import { logInToRequest } from "../../../tests/helpers/nextRequest";
import { readPost, savePost } from "../../../tests/helpers/posts";
import { saveStaff } from "../../../tests/helpers/testAuth";

import { restorePosts } from "./restorePosts";

vi.mock("next/headers", () => import("../../../tests/helpers/nextRequest"));
vi.mock("next/cache", () => ({ refresh: vi.fn(), updateTag: vi.fn() }));

const trashedAt = new Date("2026-03-02T12:00:00Z");
const refusal = {
  serverError: "Lo seleccionado ya no está en la Papelera.",
};

beforeEach(async () => {
  await db.delete(posts);
  await db.delete(user);
  vi.clearAllMocks();
});

describe("restorePosts", () => {
  it("brings posts back as drafts with their latest text, keeping the address, the first date and the versions", async () => {
    await logInToRequest("admin@botica.test", "admin");
    const guest = await saveStaff("invitado@botica.test", "guest");
    const firstPublishedAt = new Date("2026-01-05T12:00:00Z");
    const published = await savePost({
      authorId: guest.id,
      title: "Cambiada",
      state: "changes",
      published: { title: "Original" },
      slug: "original",
      firstPublishedAt,
      trashedAt,
    });
    const draft = await savePost({ authorId: guest.id, trashedAt });
    const left = await savePost({ authorId: guest.id, trashedAt });

    expect(await restorePosts([published.id, draft.id])).toEqual({
      data: { count: 2 },
    });

    expect(await readPost(published.id)).toMatchObject({
      trashedAt: null,
      publishedVersionId: null,
      hasChanges: false,
      title: "Cambiada",
      slug: "original",
      firstPublishedAt,
      versions: [{ title: "Original" }],
    });
    expect((await readPost(draft.id)).trashedAt).toBeNull();
    expect((await readPost(left.id)).trashedAt).toEqual(trashedAt);
    expect(refresh).toHaveBeenCalledOnce();
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("restores only an Invitado's own drafts, not what was on the site", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const other = await saveStaff("invitada@botica.test", "guest");
    const mine = await savePost({ authorId: guest.id, trashedAt });
    const published = await savePost({
      authorId: guest.id,
      state: "published",
      trashedAt,
    });
    const theirs = await savePost({ authorId: other.id, trashedAt });
    const before = await readPost(published.id);

    expect(await restorePosts([mine.id, published.id, theirs.id])).toEqual({
      data: { count: 1 },
    });

    expect((await readPost(mine.id)).trashedAt).toBeNull();
    expect(await readPost(published.id)).toEqual(before);
    expect((await readPost(theirs.id)).trashedAt).toEqual(trashedAt);
  });

  it("never unpublishes a post that is not in the Papelera", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    const { id } = await savePost({
      authorId: admin.id,
      title: "En el sitio",
      state: "published",
    });
    const before = await readPost(id);

    expect(await restorePosts([id])).toEqual(refusal);
    expect(await readPost(id)).toEqual(before);
    // The page still showed it as deleted.
    expect(refresh).toHaveBeenCalledOnce();
  });
});
