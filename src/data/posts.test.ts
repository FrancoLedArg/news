import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import { posts } from "@/lib/db/schema";

import { logInToRequest } from "../../tests/helpers/nextRequest";
import { savePost } from "../../tests/helpers/posts";
import { saveStaff } from "../../tests/helpers/testAuth";

import { getPostsList } from "./posts";

vi.mock("next/headers", () => import("../../tests/helpers/nextRequest"));

const noFilters = {
  q: "",
  category: [],
  author: [],
  order: "oldest",
  page: 1,
} as const;

beforeEach(async () => {
  await db.delete(posts);
  await db.delete(user);
});

async function savePostsOf(author: { id: string }, name: string) {
  await savePost({ authorId: author.id, title: `Nota de ${name}` });
  await savePost({
    authorId: author.id,
    title: `Borrada de ${name}`,
    trashedAt: new Date(),
  });
}

describe("getPostsList", () => {
  it("gives an Administrador everyone's posts outside the Papelera", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");
    await savePostsOf(admin, "admin");
    await savePostsOf(await saveStaff("ana@botica.test", "guest"), "ana");

    const { rows, matchCount, total } = await getPostsList(noFilters);

    expect(rows.map(({ title }) => title)).toEqual([
      "Nota de admin",
      "Nota de ana",
    ]);
    expect({ matchCount, total }).toEqual({ matchCount: 2, total: 2 });
  });

  it("gives an Invitado only their own posts, whatever author they ask for", async () => {
    const guest = await logInToRequest("invitado@botica.test", "guest");
    const ana = await saveStaff("ana@botica.test", "guest");
    await savePostsOf(guest, "invitado");
    await savePostsOf(ana, "ana");

    const { rows, matchCount, total } = await getPostsList({
      ...noFilters,
      author: [Number(ana.id)],
    });

    expect(rows.map(({ title }) => title)).toEqual(["Nota de invitado"]);
    expect({ matchCount, total }).toEqual({ matchCount: 1, total: 1 });
  });
});
