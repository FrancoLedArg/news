import "server-only";

import { cache } from "react";

import { requireAuth } from "@/lib/auth/requireAuth";
import { db } from "@/lib/db";
import { categories } from "@/lib/db/schema";
import { alphabetical } from "@/utils/alphabetical";
import { slugify } from "@/utils/slugify";

const perPage = 20;

export async function getCategoriesList({
  q,
  order,
  page,
}: {
  q: string;
  order: "newest" | "oldest";
  page: number;
}) {
  await requireAuth("admin");
  const direction = order === "oldest" ? "asc" : "desc";

  // The address is the name without accents, capitals or symbols, so a search compares with it.
  const matching = { ...(q && { slug: { like: `%${slugify(q)}%` } }) };

  const [rows, { length: matchCount }, total] = await Promise.all([
    db.query.categories.findMany({
      columns: { id: true, name: true, slug: true },
      where: matching,
      orderBy: { createdAt: direction, id: direction },
      limit: perPage,
      offset: (page - 1) * perPage,
    }),
    db.query.categories.findMany({ columns: { id: true }, where: matching }),
    db.$count(categories),
  ]);

  return {
    rows,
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
      description: true,
      createdAt: true,
      updatedAt: true,
    },
    where: { id },
  });
});

export async function getCategoryOptions() {
  await requireAuth();

  const rows = await db.query.categories.findMany({
    columns: { id: true, name: true },
    orderBy: (table) => alphabetical(table.name),
  });
  return rows.map(({ id, name }) => ({ value: String(id), label: name }));
}
