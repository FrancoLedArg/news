import { eq } from "drizzle-orm";

import { requireAuth } from "@/lib/auth/requireAuth";
import { db } from "@/lib/db";
import { categories } from "@/lib/db/schema";
import { categoryIdSchema } from "@/lib/validation/categories";

import { FrameTrail } from "../../../_components/FrameTrail";

export default async function CategoryTrail({
  params,
}: PageProps<"/admin/categories/[id]">) {
  // The page beside it refuses an Invitado and answers an unknown category with the 404.
  const session = await requireAuth();
  if (session.user.role !== "admin") return null;

  const { data: id } = categoryIdSchema.safeParse((await params).id);
  if (!id) return null;

  const category = await db.query.categories.findFirst({
    columns: { name: true },
    where: eq(categories.id, id),
  });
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
