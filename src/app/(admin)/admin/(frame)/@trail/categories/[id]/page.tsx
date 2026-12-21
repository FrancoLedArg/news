import { getCategory } from "@/data/categories";
import { categoryIdSchema } from "@/lib/validation/categories";

import { FrameTrail } from "../../../_components/FrameTrail";

export default async function CategoryTrail({
  params,
}: PageProps<"/admin/categories/[id]">) {
  // The page beside it refuses an Invitado and answers an unknown category with the 404.
  const { data: id } = categoryIdSchema.safeParse((await params).id);
  if (!id) return null;

  const category = await getCategory(id);
  if (!category) return null;

  return (
    <FrameTrail
      steps={[
        { label: "Categorías", href: "/categories" },
        { label: category.name },
      ]}
    />
  );
}
