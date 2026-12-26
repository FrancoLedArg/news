import "server-only";

import type { AnyColumn } from "drizzle-orm";
import { cache } from "react";

import { env } from "@/env";
import { requireAuth } from "@/lib/auth/requireAuth";
import { db } from "@/lib/db";
import { maxTrashedPosts } from "@/lib/validation/posts";
import { alphabetical } from "@/utils/alphabetical";
import { slugify } from "@/utils/slugify";

import { withPhotos } from "./images";

const perPage = 20;

// One state per post: a draft has no published version; a published one may have unpublished changes.
const inPostState = {
  draft: { publishedVersionId: { isNull: true } },
  published: { publishedVersionId: { isNotNull: true }, hasChanges: false },
  changes: { publishedVersionId: { isNotNull: true }, hasChanges: true },
} as const;

function postState({
  publishedVersionId,
  hasChanges,
}: {
  publishedVersionId: number | null;
  hasChanges: boolean;
}): keyof typeof inPostState {
  if (!publishedVersionId) return "draft";
  return hasChanges ? "changes" : "published";
}

// An Invitado only reads their own posts.
function visibleTo(user: { id: string; role?: string | null }) {
  return user.role === "admin" ? {} : { authorId: Number(user.id) };
}

export const postRow = {
  columns: {
    id: true,
    title: true,
    updatedAt: true,
    publishedVersionId: true,
    hasChanges: true,
  },
  with: {
    author: { columns: { name: true } },
    cover: { columns: { filename: true } },
    categories: {
      columns: { name: true },
      orderBy: (table: { name: AnyColumn }) => alphabetical(table.name),
    },
  },
} as const;

export function withPostState<Post extends Parameters<typeof postState>[0]>({
  publishedVersionId,
  hasChanges,
  ...post
}: Post) {
  return { ...post, state: postState({ publishedVersionId, hasChanges }) };
}

// An unpublished post keeps its address, but readers no longer find it there.
function siteUrl({
  publishedVersionId,
  slug,
}: {
  publishedVersionId: number | null;
  slug: string | null;
}) {
  if (!publishedVersionId || !slug) return null;
  return new URL(`/post/${slug}`, env.SITE_URL).href;
}

export async function getPostsList({
  q,
  state,
  category,
  author,
  order,
  page,
}: {
  q: string;
  state?: keyof typeof inPostState | null;
  category: readonly number[];
  author: readonly number[];
  order: "newest" | "oldest";
  page: number;
}) {
  const { user } = await requireAuth();
  const isAdmin = user.role === "admin";
  const direction = order === "oldest" ? "asc" : "desc";

  const listed = {
    ...visibleTo(user),
    trashedAt: { isNull: true },
  } as const;
  const matching = {
    ...listed,
    ...(q && { searchTitle: { like: `%${slugify(q)}%` } }),
    ...(state && inPostState[state]),
    ...(category.length > 0 && { categories: { id: { in: [...category] } } }),
    ...(isAdmin && author.length > 0 && { authorId: { in: [...author] } }),
  };

  const [rows, { length: matchCount }, { length: total }] = await Promise.all([
    db.query.posts.findMany({
      ...postRow,
      where: matching,
      orderBy: { createdAt: direction, id: direction },
      limit: perPage,
      offset: (page - 1) * perPage,
    }),
    db.query.posts.findMany({ columns: { id: true }, where: matching }),
    db.query.posts.findMany({ columns: { id: true }, where: listed }),
  ]);

  return {
    rows: rows.map(withPostState),
    matchCount,
    total,
    pageCount: Math.ceil(matchCount / perPage),
  };
}

export async function getTrashedPosts() {
  const { user } = await requireAuth();

  return db.query.posts.findMany({
    columns: { id: true, title: true, trashedAt: true },
    with: postRow.with,
    where: {
      ...visibleTo(user),
      // What was on the site when it was deleted is for the Administradores.
      ...(user.role !== "admin" && { publishedVersionId: { isNull: true } }),
      trashedAt: { isNotNull: true },
    },
    orderBy: { trashedAt: "desc", id: "desc" },
    limit: maxTrashedPosts,
  });
}

// Cached for the request: a post's writing page and its trail both read it.
export const getPost = cache(async (id: number) => {
  const { user } = await requireAuth();

  const post = await db.query.posts.findFirst({
    columns: {
      title: true,
      summary: true,
      caption: true,
      body: true,
      publishedVersionId: true,
      hasChanges: true,
      slug: true,
    },
    with: {
      categories: { columns: { id: true }, orderBy: { id: "asc" } },
      cover: { columns: { id: true, filename: true, alt: true } },
    },
    where: {
      ...visibleTo(user),
      id,
      trashedAt: { isNull: true },
    },
  });
  if (!post) return undefined;

  return {
    title: post.title,
    summary: post.summary,
    cover: post.cover,
    caption: post.caption,
    body: await withPhotos(db, post.body),
    categoryIds: post.categories.map((category) => category.id),
    state: postState(post),
    siteUrl: siteUrl(post),
  };
});

// Cached for the request: a published post's page and its trail both read it.
export const getPostOverview = cache(async (id: number) => {
  const { user } = await requireAuth();

  const post = await db.query.posts.findFirst({
    columns: {
      title: true,
      publishedVersionId: true,
      hasChanges: true,
      slug: true,
      firstPublishedAt: true,
      updatedAt: true,
    },
    with: {
      author: postRow.with.author,
      categories: postRow.with.categories,
    },
    where: {
      ...visibleTo(user),
      id,
      trashedAt: { isNull: true },
    },
  });
  if (!post) return undefined;

  const { publishedVersionId, hasChanges, slug, ...facts } = post;
  return {
    ...facts,
    state: postState({ publishedVersionId, hasChanges }),
    siteUrl: siteUrl({ publishedVersionId, slug }),
  };
});
