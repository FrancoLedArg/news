import { Skeleton } from "@/components/ui/skeleton";

export default function CategoriesLoading() {
  return (
    <div className="flex flex-1 flex-col gap-6 p-8">
      <Skeleton className="h-8 w-48" />
      <div className="flex flex-1 flex-col gap-4">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="flex-1 rounded-xl" />
      </div>
    </div>
  );
}
