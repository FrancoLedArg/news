import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";

import { updateCategory } from "@/actions/categories/updateCategory";
import { requireAuth } from "@/lib/auth/requireAuth";
import { db } from "@/lib/db";
import { categories, categoryOldSlugs } from "@/lib/db/schema";
import { categoryIdSchema } from "@/lib/validation/categories";

import { CategoryForm } from "../_components/CategoryForm";

export default async function CategoryPage({
  params,
}: PageProps<"/admin/categories/[id]">) {
  await requireAuth("admin");

  const { data: id } = categoryIdSchema.safeParse((await params).id);
  if (!id) notFound();

  const category = await db.query.categories.findFirst({
    columns: { name: true, description: true },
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
    <CategoryForm
      title={category.name}
      action={updateCategory.bind(null, id)}
      values={{
        name: category.name,
        description: category.description ?? "",
      }}
      savedMessage="Cambios guardados"
    >
      {category.oldSlugs.length > 0 ? (
        <div className="flex flex-col gap-2 text-sm">
          <h2 className="font-medium">Direcciones anteriores</h2>
          <ul className="flex flex-col gap-1 text-muted-foreground">
            {category.oldSlugs.map(({ slug }) => (
              <li key={slug}>/category/{slug}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </CategoryForm>
  );
}
