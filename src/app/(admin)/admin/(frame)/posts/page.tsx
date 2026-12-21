import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import * as z from "zod";

import { FilterChecklist } from "@/components/FilterChecklist";
import { FilterChoice } from "@/components/FilterChoice";
import { FiltersMenu } from "@/components/FiltersMenu";
import { ListHeader } from "@/components/ListHeader";
import { ListPagination } from "@/components/ListPagination";
import { OrderMenu } from "@/components/OrderMenu";
import { SearchField } from "@/components/SearchField";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireAuth } from "@/lib/auth/requireAuth";
import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import { categories, postCategories, posts } from "@/lib/db/schema";
import { inPostState, postState, staffPosts } from "@/utils/db/posts";

import { PostCover } from "./_components/PostCover";
import { PostLink } from "./_components/PostLink";
import { PostState } from "./_components/PostState";
import { shortDate } from "./_utils/shortDate";

const perPage = 20;

// A repeated param comes as an array, a single one as a string.
const ids = z
  .preprocess(
    (value) => [value ?? []].flat(),
    z.array(z.coerce.number().pipe(z.int32().positive())),
  )
  .catch([]);

const listParamsSchema = z.object({
  q: z.string().max(50).catch(""),
  state: z.enum(["draft", "published", "changes"]).optional().catch(undefined),
  category: ids,
  author: ids,
  order: z.enum(["last-change", "published", "a-z"]).catch("last-change"),
  page: z.coerce.number().pipe(z.int().positive()).catch(1),
});

// The database's default order puts accents and lowercase after the Z.
const byTitle = sql`${posts.title} collate "es-x-icu"`;
const byName = sql`${categories.name} collate "es-x-icu"`;

const orderBy = {
  "last-change": [desc(posts.updatedAt), desc(posts.id)],
  published: [sql`${posts.firstPublishedAt} desc nulls last`, desc(posts.id)],
  "a-z": [asc(byTitle), asc(posts.id)],
};

export default async function PostsPage({
  searchParams,
}: PageProps<"/admin/posts">) {
  const session = await requireAuth();
  const isAdmin = session.user.role === "admin";

  const { q, state, category, author, order, page } = listParamsSchema.parse(
    await searchParams,
  );

  const listed = staffPosts(session.user);
  const matching = and(
    listed,
    // unaccent can turn symbols into LIKE wildcards, so the search escapes them after it.
    q
      ? sql`unaccent(${posts.title}) ilike '%' || regexp_replace(unaccent(${q}), ${String.raw`([\\%_])`}, ${String.raw`\\\1`}, 'g') || '%'`
      : undefined,
    state ? inPostState[state] : undefined,
    category.length > 0
      ? inArray(
          posts.id,
          db
            .select({ postId: postCategories.postId })
            .from(postCategories)
            .where(inArray(postCategories.categoryId, category)),
        )
      : undefined,
    isAdmin && author.length > 0 ? inArray(posts.authorId, author) : undefined,
  );

  const [rows, matchCount, total, categoryOptions, authorOptions] =
    await Promise.all([
      db
        .select({
          id: posts.id,
          title: posts.title,
          state: postState,
          updatedAt: posts.updatedAt,
          author: user.name,
          categoryNames: sql<
            string | null
          >`string_agg(${categories.name}, ', ' order by ${byName})`,
        })
        .from(posts)
        .innerJoin(user, eq(user.id, posts.authorId))
        .leftJoin(postCategories, eq(postCategories.postId, posts.id))
        .leftJoin(categories, eq(categories.id, postCategories.categoryId))
        .where(matching)
        .groupBy(posts.id, user.id)
        .orderBy(...orderBy[order])
        .limit(perPage)
        .offset((page - 1) * perPage),
      db.$count(posts, matching),
      db.$count(posts, listed),
      db
        .select({
          value: sql<string>`${categories.id}::text`,
          label: categories.name,
        })
        .from(categories)
        .orderBy(asc(byName)),
      isAdmin
        ? db
            .select({ value: sql<string>`${user.id}::text`, label: user.name })
            .from(user)
            .orderBy(sql`${user.name} collate "es-x-icu"`)
        : [],
    ]);
  const pageCount = Math.ceil(matchCount / perPage);
  if (page > 1 && page > pageCount) notFound();
  const now = new Date();

  return (
    <div className="flex flex-1 flex-col gap-6 p-4 sm:h-[calc(100svh-(--spacing(12)))] sm:flex-none sm:p-8 sm:pt-4">
      <ListHeader title="Notas" />
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <SearchField
            label="Buscar notas"
            placeholder="Buscar por título"
            className="max-sm:w-full sm:flex-1"
          />
          <FiltersMenu
            params={
              isAdmin ? ["state", "category", "author"] : ["state", "category"]
            }
          >
            <FilterChoice
              param="state"
              label="Estado"
              options={[
                { value: "all", label: "Todas" },
                { value: "draft", label: "Borradores" },
                { value: "published", label: "Publicadas" },
                { value: "changes", label: "Con cambios" },
              ]}
            />
            <FilterChecklist
              param="category"
              label="Categorías"
              options={categoryOptions}
              searchLabel="Buscar una categoría"
              className="sm:w-96"
            />
            {isAdmin ? (
              <FilterChecklist
                param="author"
                label="Autor"
                options={authorOptions}
                className="sm:w-52"
              />
            ) : null}
          </FiltersMenu>
          <OrderMenu
            orders={[
              { value: "last-change", label: "Último cambio" },
              { value: "published", label: "Fecha de publicación" },
              { value: "a-z", label: "Título A a Z" },
            ]}
          />
        </div>
        {total === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>Todavía no hay notas.</EmptyTitle>
              <EmptyDescription>
                Las notas aparecen aquí desde que se crean.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : matchCount === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>Ninguna nota coincide.</EmptyTitle>
              <EmptyDescription>
                Pruebe con otra búsqueda o quite los filtros.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border">
            <div className="min-h-0 flex-1 overflow-auto [&_[data-slot=table-container]]:overflow-visible">
              <Table className="table-fixed max-md:hidden">
                <TableHeader className="sticky top-0 z-10 bg-background">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-24">Foto</TableHead>
                    <TableHead>Título</TableHead>
                    {isAdmin ? (
                      <TableHead className="w-40 max-lg:hidden">
                        Autor
                      </TableHead>
                    ) : null}
                    <TableHead className="w-36">Estado</TableHead>
                    <TableHead className="w-32">Último cambio</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((post) => (
                    <TableRow key={post.id} className="relative h-16">
                      <TableCell>
                        <PostCover />
                      </TableCell>
                      <TableCell>
                        <PostLink post={post} className="block truncate" />
                        <span className="block truncate type-body-sm text-muted-foreground">
                          {post.categoryNames ?? "Sin categorías"}
                        </span>
                      </TableCell>
                      {isAdmin ? (
                        <TableCell className="truncate text-foreground-soft max-lg:hidden">
                          {post.author}
                        </TableCell>
                      ) : null}
                      <TableCell>
                        <PostState state={post.state} />
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {shortDate(post.updatedAt, now)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <ul className="divide-y divide-rule md:hidden">
                {rows.map((post) => (
                  <li
                    key={post.id}
                    className="relative flex gap-3 px-4 py-3 hover:bg-accent"
                  >
                    <PostCover className="mt-0.5 w-20 self-start" />
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <PostLink post={post} className="line-clamp-2" />
                      <span className="truncate type-body-sm text-muted-foreground">
                        {post.categoryNames ?? "Sin categorías"}
                      </span>
                      <div className="flex items-center justify-between gap-2 type-body-sm">
                        <PostState state={post.state} />
                        <span className="text-muted-foreground">
                          {isAdmin ? `${post.author.split(" ")[0]} · ` : null}
                          {shortDate(post.updatedAt, now)}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-t bg-muted px-4 py-1.5 type-body-sm text-muted-foreground">
              <p>
                {matchCount === total ? total : `${matchCount} de ${total}`}{" "}
                {total === 1 ? "nota" : "notas"}
              </p>
              {pageCount > 1 ? <ListPagination pageCount={pageCount} /> : null}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
