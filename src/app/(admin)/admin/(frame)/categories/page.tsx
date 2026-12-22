import { Add01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createLoader } from "nuqs/server";

import { ListHeader } from "@/components/ListHeader";
import { ListPagination } from "@/components/ListPagination";
import { NewCategoryDialog } from "@/components/NewCategoryDialog";
import { OrderMenu } from "@/components/OrderMenu";
import { SearchField } from "@/components/SearchField";
import { Button } from "@/components/ui/button";
import { DialogTrigger } from "@/components/ui/dialog";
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
import { getCategoriesList } from "@/data/categories";
import { requireAuth } from "@/lib/auth/requireAuth";
import { listSearchParams } from "@/utils/listSearchParams";

const loadSearchParams = createLoader(listSearchParams);

export default async function CategoriesPage({
  searchParams,
}: PageProps<"/admin/categories">) {
  await requireAuth("admin");

  const { q, order, page } = await loadSearchParams(searchParams);

  const { rows, matchCount, total, pageCount } = await getCategoriesList({
    q,
    order,
    page,
  });
  if (page > 1 && page > pageCount) notFound();

  return (
    <div className="flex flex-1 flex-col gap-6 p-4 sm:h-[calc(100svh-(--spacing(12)))] sm:flex-none sm:p-8 sm:pt-4">
      <ListHeader title="Categorías">
        <NewCategoryDialog>
          <DialogTrigger render={<Button />}>
            <HugeiconsIcon
              icon={Add01Icon}
              strokeWidth={2}
              data-icon="inline-start"
              aria-hidden
            />
            Nueva categoría
          </DialogTrigger>
        </NewCategoryDialog>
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
              {pageCount > 1 ? (
                <ListPagination page={page} pageCount={pageCount} />
              ) : null}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
