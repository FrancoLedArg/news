import "server-only";

import { cache } from "react";

import { requireAuth } from "@/lib/auth/requireAuth";
import { db } from "@/lib/db";
import { categories } from "@/lib/db/schema";
import { alphabetical } from "@/utils/alphabetical";
import { slugify } from "@/utils/slugify";

import { postRow, withPostState } from "./posts";

const perPage = 20;

export async function getCategoriesList({
  q,
  order,
  page,
}: {
  q: string;
  order: "newest" | "oldest" | "most-posts";
  page: number;
}) {
  await requireAuth("admin");
  const direction = order === "oldest" ? "asc" : "desc";

  // The address is the name without accents, capitals or symbols, so a search compares with it.
  const matching = { ...(q && { slug: { like: `%${slugify(q)}%` } }) };

  const [rows, { length: matchCount }, total] = await Promise.all([
    db.query.categories.findMany({
      columns: { id: true, name: true, slug: true },
      with: { publishedPosts: { columns: { id: true } } },
      where: matching,
      orderBy: {
        ...(order === "most-posts" && { publishedPosts: "desc(count)" }),
        createdAt: direction,
        id: direction,
      },
      limit: perPage,
      offset: (page - 1) * perPage,
    }),
    db.query.categories.findMany({ columns: { id: true }, where: matching }),
    db.$count(categories),
  ]);

  return {
    rows: rows.map(({ publishedPosts, ...category }) => ({
      ...category,
      postCount: publishedPosts.length,
    })),
    matchCount,
    total,
    pageCount: Math.ceil(matchCount / perPage),
  };
}

// Cached for the request: a category's page and its trail both read it.
export const getCategory = cache(async (id: number) => {
  const { user } = await requireAuth();
  // Not a refusal: the trail shows nothing to an Invitado, and the page refuses them itself.
  if (user.role !== "admin") return undefined;

  return db.query.categories.findFirst({
    columns: {
      name: true,
      slug: true,
      description: true,
      createdAt: true,
      updatedAt: true,
    },
    where: { id },
  });
});

// The posts readers see in a category, or nothing for an unknown one.
export async function getCategoryPosts({
  id,
  page,
}: {
  id: number;
  page: number;
}) {
  await requireAuth("admin");

  const [category, all] = await Promise.all([
    db.query.categories.findFirst({
      columns: {},
      with: {
        publishedPosts: {
          ...postRow,
          orderBy: { createdAt: "desc", id: "desc" },
          limit: perPage,
          offset: (page - 1) * perPage,
        },
      },
      where: { id },
    }),
    db.query.categories.findFirst({
      columns: {},
      with: { publishedPosts: { columns: { id: true } } },
      where: { id },
    }),
  ]);
  if (!category || !all) return undefined;

  const total = all.publishedPosts.length;
  return {
    rows: category.publishedPosts.map(withPostState),
    total,
    pageCount: Math.ceil(total / perPage),
  };
}

// How many posts deleting a category touches, and how many of those already have each other category everywhere they have this one.
export async function getCategoryUse(id: number) {
  await requireAuth("admin");

  const categories = { columns: { id: true } } as const;
  // From the category's side: the versions have no index by post, so reading them from each post grows with the square of the posts.
  const category = await db.query.categories.findFirst({
    columns: {},
    with: {
      posts: { columns: { id: true }, with: { categories } },
      versions: { columns: { postId: true }, with: { categories } },
    },
    where: { id },
  });
  // Each copy of a post that has the category: the one being written and its versions.
  const copies = [
    ...(category?.posts ?? []).map((post) => ({ ...post, postId: post.id })),
    ...(category?.versions ?? []),
  ];
  const byPost = new Map<number, Set<number>[]>();
  for (const copy of copies) {
    const ids = new Set(copy.categories.map((other) => other.id));
    const sets = byPost.get(copy.postId);
    if (sets) sets.push(ids);
    else byPost.set(copy.postId, [ids]);
  }

  const alreadyIn: Record<number, number> = {};
  for (const [first, ...rest] of byPost.values()) {
    for (const other of first ?? []) {
      if (other !== id && rest.every((ids) => ids.has(other))) {
        alreadyIn[other] = (alreadyIn[other] ?? 0) + 1;
      }
    }
  }
  return { postCount: byPost.size, alreadyIn };
}

export async function getCategoryOptions() {
  await requireAuth();

  const rows = await db.query.categories.findMany({
    columns: { id: true, name: true },
    orderBy: (table) => alphabetical(table.name),
  });
  return rows.map(({ id, name }) => ({ value: id, label: name }));
}
