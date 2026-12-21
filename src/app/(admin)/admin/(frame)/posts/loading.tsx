import { Skeleton } from "@/components/ui/skeleton";

export default function PostsLoading() {
  return (
    <div className="flex flex-1 flex-col gap-6 p-4 sm:p-8 sm:pt-4">
      <Skeleton className="h-10 w-32" />
      <div className="flex flex-1 flex-col gap-4">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="flex-1 rounded-xl" />
      </div>
    </div>
  );
}
