import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";

import { updateCategory } from "@/actions/categories/updateCategory";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireAuth } from "@/lib/auth/requireAuth";
import { db } from "@/lib/db";
import { categories, categoryOldSlugs } from "@/lib/db/schema";
import { categoryIdSchema } from "@/lib/validation/categories";

import { CategoryForm } from "../_components/CategoryForm";
import { DeleteCategoryCard } from "./_components/DeleteCategoryCard";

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
      slug: true,
      createdAt: true,
      updatedAt: true,
    },
    where: eq(categories.id, id),
    with: {
      oldSlugs: {
        columns: { slug: true },
        orderBy: [asc(categoryOldSlugs.slug)],
      },
    },
  });
  if (!category) notFound();

  return (
    <div className="flex max-w-6xl flex-col gap-8 p-8">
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
          <h1 className="text-3xl font-semibold">{category.name}</h1>
          <p className="text-sm text-muted-foreground">
            Creada el {dateFormat.format(category.createdAt)} · Último cambio el{" "}
            {dateFormat.format(category.updatedAt)}
          </p>
        </div>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <CategoryForm
          action={updateCategory.bind(null, id)}
          values={{
            name: category.name,
            description: category.description ?? "",
          }}
          savedMessage="Cambios guardados"
        />
        <Card className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <CardHeader className="border-b">
            <CardTitle>Direcciones</CardTitle>
            <CardDescription>
              Las anteriores siguen llevando a esta categoría.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <dt className="text-muted-foreground">Actual</dt>
                <dd className="font-medium break-all">
                  /category/{category.slug}
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-muted-foreground">Anteriores</dt>
                {category.oldSlugs.length > 0 ? (
                  category.oldSlugs.map(({ slug }) => (
                    <dd key={slug} className="break-all">
                      /category/{slug}
                    </dd>
                  ))
                ) : (
                  <dd>Ninguna</dd>
                )}
              </div>
            </dl>
          </CardContent>
        </Card>
        <DeleteCategoryCard id={id} name={category.name} />
      </div>
    </div>
  );
}
