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
import { getCategoryOptions } from "@/data/categories";
import { getPostsList } from "@/data/posts";
import { getAuthorOptions } from "@/data/staff";
import { requireAuth } from "@/lib/auth/requireAuth";

import { PostCategories } from "./_components/PostCategories";
import { PostCover } from "./_components/PostCover";
import { PostLink } from "./_components/PostLink";
import { PostState } from "./_components/PostState";
import { shortDate } from "./_utils/shortDate";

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
  order: z.enum(["newest", "oldest"]).catch("newest"),
  page: z.coerce.number().pipe(z.int().positive()).catch(1),
});

export default async function PostsPage({
  searchParams,
}: PageProps<"/admin/posts">) {
  const session = await requireAuth();
  const isAdmin = session.user.role === "admin";

  const filters = listParamsSchema.parse(await searchParams);

  const [
    { rows, matchCount, total, pageCount },
    categoryOptions,
    authorOptions,
  ] = await Promise.all([
    getPostsList(filters),
    getCategoryOptions(),
    getAuthorOptions(),
  ]);
  if (filters.page > 1 && filters.page > pageCount) notFound();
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
              { value: "newest", label: "Más recientes" },
              { value: "oldest", label: "Más antiguas" },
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
                        <PostCategories categories={post.categories} />
                      </TableCell>
                      {isAdmin ? (
                        <TableCell className="truncate text-foreground-soft max-lg:hidden">
                          {post.author.name}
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
                      <PostCategories categories={post.categories} />
                      <div className="flex items-center justify-between gap-2 type-body-sm">
                        <PostState state={post.state} />
                        <span className="text-muted-foreground">
                          {isAdmin
                            ? `${post.author.name.split(" ")[0]} · `
                            : null}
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
