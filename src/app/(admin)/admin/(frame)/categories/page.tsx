import { sql } from "drizzle-orm";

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
      name: categories.name,
      description: categories.description,
      slug: categories.slug,
    })
    .from(categories)
    // The database's default order puts accents and lowercase after the Z.
    .orderBy(sql`${categories.name} collate "es-x-icu"`);

  return (
    <div className="flex flex-col gap-4 p-8">
      <h1 className="text-3xl font-semibold">Categorías</h1>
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
            {rows.map(({ name, description, slug }) => (
              <TableRow key={slug}>
                <TableCell className="font-medium">{name}</TableCell>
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
