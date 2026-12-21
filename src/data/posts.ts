import "server-only";

import { requireAuth } from "@/lib/auth/requireAuth";
import { db } from "@/lib/db";
import { alphabetical } from "@/utils/alphabetical";
import { slugify } from "@/utils/slugify";

const perPage = 20;

// One state per post: a draft has no published version; a published one may have unpublished changes.
const inPostState = {
  draft: { publishedVersionId: { isNull: true } },
  published: { publishedVersionId: { isNotNull: true }, hasChanges: false },
  changes: { publishedVersionId: { isNotNull: true }, hasChanges: true },
} as const;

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
    ...(!isAdmin && { authorId: Number(user.id) }),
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
      columns: {
        id: true,
        title: true,
        publishedVersionId: true,
        hasChanges: true,
        updatedAt: true,
      },
      with: {
        author: { columns: { name: true } },
        categories: {
          columns: { name: true },
          orderBy: (table) => alphabetical(table.name),
        },
      },
      where: matching,
      orderBy: { createdAt: direction, id: direction },
      limit: perPage,
      offset: (page - 1) * perPage,
    }),
    db.query.posts.findMany({ columns: { id: true }, where: matching }),
    db.query.posts.findMany({ columns: { id: true }, where: listed }),
  ]);

  return {
    rows: rows.map(({ publishedVersionId, hasChanges, ...post }) => ({
      ...post,
      state: !publishedVersionId
        ? ("draft" as const)
        : hasChanges
          ? ("changes" as const)
          : ("published" as const),
    })),
    matchCount,
    total,
    pageCount: Math.ceil(matchCount / perPage),
  };
}
