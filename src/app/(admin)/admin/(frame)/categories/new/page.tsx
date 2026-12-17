import { requireAuth } from "@/lib/auth/requireAuth";

import { CategoryForm } from "../_components/CategoryForm";

export default async function NewCategoryPage() {
  await requireAuth("admin");

  return <CategoryForm />;
}
