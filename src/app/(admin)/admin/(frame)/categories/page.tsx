import { asc, desc, like, sql } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import * as z from "zod";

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
import { categories } from "@/lib/db/schema";
import { slugify } from "@/utils/slugify";

import { NewCategoryDialog } from "./_components/NewCategoryDialog";

const perPage = 20;

const listParamsSchema = z.object({
  q: z.string().max(50).catch(""),
  order: z.enum(["a-z", "z-a", "newest", "oldest"]).catch("a-z"),
  page: z.coerce.number().pipe(z.int().positive()).catch(1),
});

// The database's default order puts accents and lowercase after the Z.
const byName = sql`${categories.name} collate "es-x-icu"`;

const orderBy = {
  "a-z": [asc(byName)],
  "z-a": [desc(byName)],
  newest: [desc(categories.createdAt), desc(categories.id)],
  oldest: [asc(categories.createdAt), asc(categories.id)],
};

export default async function CategoriesPage({
  searchParams,
}: PageProps<"/admin/categories">) {
  await requireAuth("admin");

  const { q, order, page } = listParamsSchema.parse(await searchParams);

  const [rows, matchCount, total] = await Promise.all([
    db
      .select({
        id: categories.id,
        name: categories.name,
        slug: categories.slug,
      })
      .from(categories)
      // The address is the name without accents, capitals or symbols, so a search compares with it.
      .where(q ? like(categories.slug, `%${slugify(q)}%`) : undefined)
      .orderBy(...orderBy[order])
      .limit(perPage)
      .offset((page - 1) * perPage),
    db.$count(
      categories,
      q ? like(categories.slug, `%${slugify(q)}%`) : undefined,
    ),
    db.$count(categories),
  ]);
  const pageCount = Math.ceil(matchCount / perPage);
  if (page > 1 && page > pageCount) notFound();

  return (
    <div className="flex flex-1 flex-col gap-6 p-4 sm:h-[calc(100svh-(--spacing(12)))] sm:flex-none sm:p-8 sm:pt-4">
      <ListHeader title="Categorías">
        <NewCategoryDialog />
      </ListHeader>
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <SearchField
            label="Buscar categorías"
            placeholder="Buscar por nombre"
            className="max-sm:w-full sm:flex-1"
          />
          <OrderMenu
            orders={[
              { value: "a-z", label: "A a Z" },
              { value: "z-a", label: "Z a A" },
              { value: "newest", label: "Más recientes" },
              { value: "oldest", label: "Más antiguas" },
            ]}
          />
        </div>
        {total === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>Todavía no hay categorías.</EmptyTitle>
            </EmptyHeader>
          </Empty>
        ) : matchCount === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>Ninguna categoría coincide.</EmptyTitle>
              <EmptyDescription>
                No hay categorías con «{q}» en el nombre.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border">
            <div className="min-h-0 flex-1 overflow-auto [&_[data-slot=table-container]]:overflow-visible">
              <Table>
                <TableHeader className="sticky top-0 bg-background">
                  <TableRow>
                    <TableHead className="w-full">Nombre</TableHead>
                    <TableHead className="max-sm:hidden">Dirección</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map(({ id, name, slug }) => (
                    <TableRow key={id}>
                      <TableCell className="type-label">
                        <Link
                          href={`/categories/${id}`}
                          className="underline-offset-4 hover:underline"
                        >
                          {name}
                        </Link>
                      </TableCell>
                      <TableCell className="text-muted-foreground max-sm:hidden">
                        /category/{slug}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-t bg-muted px-4 py-1.5 type-body-sm text-muted-foreground">
              <p>
                {q ? `${matchCount} de ${total}` : total}{" "}
                {total === 1 ? "categoría" : "categorías"}
              </p>
              {pageCount > 1 ? <ListPagination pageCount={pageCount} /> : null}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
