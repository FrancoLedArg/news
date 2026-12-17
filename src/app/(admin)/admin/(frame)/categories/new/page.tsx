import Link from "next/link";

import { createCategory } from "@/actions/categories/createCategory";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { requireAuth } from "@/lib/auth/requireAuth";

import { CategoryForm } from "../_components/CategoryForm";

export default async function NewCategoryPage() {
  await requireAuth("admin");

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
              <BreadcrumbPage>Nueva categoría</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <h1 className="text-3xl font-semibold">Nueva categoría</h1>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <CategoryForm
          action={createCategory}
          values={{ name: "", description: "" }}
          savedMessage="Categoría creada"
        />
      </div>
    </div>
  );
}
