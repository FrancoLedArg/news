import { eq, sql } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import {
  categories,
  postCategories,
  posts,
  postVersionCategories,
  postVersions,
} from "@/lib/db/schema";

import { saveCategory } from "../../../tests/helpers/categories";
import {
  logInToRequest,
  logOutOfRequest,
} from "../../../tests/helpers/nextRequest";
import { readPost, savePost } from "../../../tests/helpers/posts";
import { saveStaff } from "../../../tests/helpers/testAuth";

import { deletePostsForever } from "./deletePostsForever";

vi.mock("next/headers", () => import("../../../tests/helpers/nextRequest"));
vi.mock("next/cache", () => ({ refresh: vi.fn(), updateTag: vi.fn() }));

const trashedAt = new Date("2026-03-02T12:00:00Z");
const refusal = {
  serverError: "Lo seleccionado ya no está en la Papelera.",
};

async function leftIds() {
  const left = await db.query.posts.findMany({
    columns: { id: true },
    orderBy: { id: "asc" },
  });
  return left.map(({ id }) => id);
}

beforeEach(async () => {
  await db.delete(posts);
  await db.delete(categories);
  await db.delete(user);
  vi.clearAllMocks();
});

describe("deletePostsForever", () => {
  it("deletes posts with their categories and versions, and leaves the rest of the Papelera", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    const guest = await saveStaff("invitado@botica.test", "guest");
    const cultura = await saveCategory({ name: "Cultura", slug: "cultura" });
    const published = await savePost({
      authorId: guest.id,
      title: "Publicada",
      categoryIds: [cultura.id],
      state: "published",
      trashedAt,
    });
    const draft = await savePost({ authorId: admin.id, trashedAt });
    const left = await savePost({
      authorId: admin.id,
      title: "Se queda",
      categoryIds: [cultura.id],
      state: "published",
      trashedAt,
    });
    const before = await readPost(left.id);

    expect(await deletePostsForever([published.id, draft.id])).toEqual({
      data: { count: 2 },
    });

    expect(await leftIds()).toEqual([left.id]);
    expect(await readPost(left.id)).toEqual(before);
    expect(await db.$count(postCategories)).toBe(1);
    expect(await db.$count(postVersions)).toBe(1);
    expect(await db.$count(postVersionCategories)).toBe(1);
    expect(await db.$count(categories)).toBe(1);
    expect(refresh).toHaveBeenCalledOnce();
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("deletes only an Invitado's own drafts, not what was on the site", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const other = await saveStaff("invitada@botica.test", "guest");
    const mine = await savePost({ authorId: guest.id, trashedAt });
    const published = await savePost({
      authorId: guest.id,
      state: "published",
      trashedAt,
    });
    const theirs = await savePost({ authorId: other.id, trashedAt });

    expect(
      await deletePostsForever([mine.id, published.id, theirs.id]),
    ).toEqual({ data: { count: 1 } });
    expect(await leftIds()).toEqual([published.id, theirs.id]);

    vi.clearAllMocks();
    expect(await deletePostsForever([published.id, theirs.id])).toEqual(
      refusal,
    );
    expect(await leftIds()).toEqual([published.id, theirs.id]);
    // The page still showed them.
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("never deletes a post that is not in the Papelera", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    const trashed = await savePost({ authorId: admin.id, trashedAt });
    const { id } = await savePost({ authorId: admin.id });

    expect(await deletePostsForever([id])).toEqual(refusal);
    expect(await deletePostsForever([trashed.id, id])).toEqual({
      data: { count: 1 },
    });
    expect(await leftIds()).toEqual([id]);
  });

  it("never deletes a post restored while its delete waits", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    const { id } = await savePost({ authorId: admin.id, trashedAt });
    let finishRestoring = () => {};
    const isDeleteWaiting = new Promise<void>((resolve) => {
      finishRestoring = resolve;
    });
    let deleting: ReturnType<typeof deletePostsForever> | undefined;
    const restoring = db.transaction(async (tx) => {
      await tx.update(posts).set({ trashedAt: null }).where(eq(posts.id, id));
      deleting = deletePostsForever([id]);
      await isDeleteWaiting;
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
    finishRestoring();
    await restoring;

    expect(await deleting).toEqual(refusal);
    expect(await leftIds()).toEqual([id]);
  });

  it("takes at most as many posts as the Papelera shows", async () => {
    await logInToRequest("admin@botica.test", "admin");
    const ids = Array.from({ length: 1001 }, (_, index) => index + 1);

    const { validationErrors } = await deletePostsForever(ids);

    expect(validationErrors).toBeDefined();
    expect(await deletePostsForever(ids.slice(1))).toEqual(refusal);
  });

  it("deletes nothing for someone who is not logged in", async () => {
    const admin = await saveStaff("admin@botica.test", "admin");
    const { id } = await savePost({ authorId: admin.id, trashedAt });
    logOutOfRequest();

    await expect(deletePostsForever([id])).rejects.toThrow("NEXT_REDIRECT");
    expect(await leftIds()).toEqual([id]);
  });
});
