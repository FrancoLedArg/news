import { ConstructionIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { requireAuth } from "@/lib/auth/requireAuth";
import { db } from "@/lib/db";
import { categories } from "@/lib/db/schema";
import { categoryIdSchema } from "@/lib/validation/categories";

import { CategoryTabs } from "./_components/CategoryTabs";
import { DeleteCategoryCard } from "./_components/DeleteCategoryCard";
import { EditCategoryCard } from "./_components/EditCategoryCard";

const dateFormat = new Intl.DateTimeFormat("es-AR", {
  timeZone: "America/Argentina/Buenos_Aires",
  dateStyle: "long",
});

export default async function CategoryPage({
  params,
}: PageProps<"/admin/categories/[id]">) {
  await requireAuth("admin");

  const { data: id } = categoryIdSchema.safeParse((await params).id);
  if (!id) notFound();

  const category = await db.query.categories.findFirst({
    columns: {
      name: true,
      description: true,
      createdAt: true,
      updatedAt: true,
    },
    where: eq(categories.id, id),
  });
  if (!category) notFound();

  return (
    <div className="flex flex-1 flex-col gap-6 p-8">
      <header className="flex flex-col gap-4">
        <Breadcrumb aria-label="Ruta">
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link href="/categories" />}>
                Categorías
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{category.name}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <div className="flex flex-col gap-1">
          <h1 className="type-heading-md">{category.name}</h1>
          <p className="type-body-sm text-muted-foreground">
            Creada el {dateFormat.format(category.createdAt)} · Último cambio el{" "}
            {dateFormat.format(category.updatedAt)}
          </p>
        </div>
      </header>
      <CategoryTabs>
        <TabsList variant="line">
          <TabsTrigger value="summary">Resumen</TabsTrigger>
          <TabsTrigger value="settings">Configuración</TabsTrigger>
        </TabsList>
        <TabsContent value="summary" className="flex flex-col">
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <HugeiconsIcon icon={ConstructionIcon} strokeWidth={2} />
              </EmptyMedia>
              <EmptyTitle>En construcción</EmptyTitle>
              <EmptyDescription>
                Aquí se verán las visitas y las notas de esta categoría.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </TabsContent>
        <TabsContent value="settings" className="flex max-w-3xl flex-col gap-6">
          <EditCategoryCard
            id={id}
            values={{
              name: category.name,
              description: category.description ?? "",
            }}
          />
          <DeleteCategoryCard id={id} name={category.name} />
        </TabsContent>
      </CategoryTabs>
    </div>
  );
}
