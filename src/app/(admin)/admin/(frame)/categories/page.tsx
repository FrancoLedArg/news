import { Add01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { sql } from "drizzle-orm";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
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

export default async function CategoriesPage() {
  await requireAuth("admin");

  const rows = await db
    .select({
      id: categories.id,
      name: categories.name,
      description: categories.description,
      slug: categories.slug,
    })
    .from(categories)
    // The database's default order puts accents and lowercase after the Z.
    .orderBy(sql`${categories.name} collate "es-x-icu"`);

  return (
    <div className="flex flex-col gap-4 p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">Categorías</h1>
        <Link href="/categories/new" className={buttonVariants({ size: "lg" })}>
          <HugeiconsIcon
            icon={Add01Icon}
            strokeWidth={2}
            data-icon="inline-start"
            aria-hidden
          />
          Nueva categoría
        </Link>
      </div>
      {rows.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>Todavía no hay categorías.</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead className="w-full max-lg:hidden">
                Descripción
              </TableHead>
              <TableHead className="max-sm:hidden">Dirección</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ id, name, description, slug }) => (
              <TableRow key={id}>
                <TableCell className="font-medium">
                  <Link
                    href={`/categories/${id}`}
                    className="underline-offset-4 hover:underline"
                  >
                    {name}
                  </Link>
                </TableCell>
                <TableCell className="max-w-0 truncate text-muted-foreground max-lg:hidden">
                  {description}
                </TableCell>
                <TableCell className="text-muted-foreground max-sm:hidden">
                  /category/{slug}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
