import { Skeleton } from "@/components/ui/skeleton";

export default function NewCategoryLoading() {
  return (
    <div className="flex flex-col gap-8 p-8">
      <Skeleton className="h-9 w-64" />
      <Skeleton className="h-48 w-full" />
    </div>
  );
}
