import { Skeleton } from "@/components/ui/skeleton";

export default function CategoryLoading() {
  return (
    <div className="flex flex-1 flex-col gap-6 p-4 sm:p-8">
      <div className="flex flex-col gap-4">
        <Skeleton className="h-4 w-48" />
        <div className="flex flex-col gap-1">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4.5 w-96 max-w-full" />
        </div>
      </div>
      <Skeleton className="h-10 w-full" />
      <Skeleton className="flex-1 rounded-xl" />
    </div>
  );
}
