import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import { posts } from "@/lib/db/schema";
import { emptyBody } from "@/lib/validation/postBody";

import {
  logInToRequest,
  logOutOfRequest,
} from "../../../tests/helpers/nextRequest";

import { createPost } from "./createPost";

vi.mock("next/headers", () => import("../../../tests/helpers/nextRequest"));

beforeEach(async () => {
  await db.delete(posts);
  await db.delete(user);
});

describe("createPost", () => {
  it.each(["admin", "guest"] as const)(
    "makes an empty draft owned by the caller (%s)",
    async (role) => {
      const staff = await logInToRequest(`${role}@botica.test`, role);

      const result = await createPost();

      const saved = await db.query.posts.findMany({
        with: { categories: true },
      });
      expect(saved).toMatchObject([
        {
          authorId: Number(staff.id),
          title: "",
          summary: "",
          body: emptyBody,
          publishedVersionId: null,
          slug: null,
          categories: [],
        },
      ]);
      expect(result).toEqual({ data: { id: saved[0]!.id } });
    },
  );

  it("creates nothing for someone who is not logged in", async () => {
    logOutOfRequest();

    await expect(createPost()).rejects.toThrow("NEXT_REDIRECT");

    expect(await db.$count(posts)).toBe(0);
  });
});
