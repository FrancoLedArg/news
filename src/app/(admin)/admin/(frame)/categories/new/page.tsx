import { createCategory } from "@/actions/categories/createCategory";
import { requireAuth } from "@/lib/auth/requireAuth";

import { CategoryForm } from "../_components/CategoryForm";

export default async function NewCategoryPage() {
  await requireAuth("admin");

  return (
    <CategoryForm
      title="Nueva categoría"
      action={createCategory}
      values={{ name: "", description: "" }}
      savedMessage="Categoría creada"
    />
  );
}
