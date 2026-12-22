import { Skeleton } from "@/components/ui/skeleton";

export default function EditPostLoading() {
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex h-14 items-center px-4 sm:px-8">
        <Skeleton className="h-4 w-20" />
      </div>
      <div className="flex flex-1 items-start gap-12 px-4 sm:px-8">
        <div className="mx-auto flex max-w-[680px] flex-1 flex-col gap-6 pt-6">
          <Skeleton className="h-14" />
          <Skeleton className="h-24" />
          <Skeleton className="h-46" />
          <Skeleton className="h-14" />
          <Skeleton className="h-72" />
        </div>
        <Skeleton className="mt-6 h-52 w-64 shrink-0 max-lg:hidden" />
      </div>
    </div>
  );
}
