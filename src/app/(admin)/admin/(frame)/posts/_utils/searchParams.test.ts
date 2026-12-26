import { describe, expect, it } from "vitest";

import { loadPostsSearchParams } from "./searchParams";

describe("loadPostsSearchParams", () => {
  it("reads the search, filters, order and page", () => {
    expect(
      loadPostsSearchParams(
        "?q=lluvia&state=draft&category=3&category=7&author=2&order=oldest&page=4",
      ),
    ).toEqual({
      q: "lluvia",
      state: "draft",
      category: [3, 7],
      author: [2],
      order: "oldest",
      page: 4,
    });
  });

  it.each([
    "",
    `?q=${"a".repeat(51)}`,
    "?state=trashed",
    "?category=abc&author=-1",
    "?category=1.5&author=2147483648",
    "?category=03&author=2.0",
    "?category=0x8",
    "?order=title",
    "?order=most-posts",
    "?page=0",
    "?page=1.5",
    "?page=dos",
  ])("gives the whole list for %j", (search) => {
    expect(loadPostsSearchParams(search)).toEqual({
      q: "",
      state: null,
      category: [],
      author: [],
      order: "newest",
      page: 1,
    });
  });
});
