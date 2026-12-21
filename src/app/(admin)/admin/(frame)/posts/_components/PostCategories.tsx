export function PostCategories({
  categories,
}: {
  categories: { name: string }[];
}) {
  return (
    <span className="block truncate type-body-sm text-muted-foreground">
      {categories.map(({ name }) => name).join(", ") || "Sin categorías"}
    </span>
  );
}
