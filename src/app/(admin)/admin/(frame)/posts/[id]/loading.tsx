import { Skeleton } from "@/components/ui/skeleton";

export default function PostLoading() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 p-4 sm:p-8 sm:pt-4">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
          <Skeleton className="h-8.5 max-w-xl flex-1 basis-80" />
          <Skeleton className="h-8 w-40" />
        </div>
        <Skeleton className="h-17.5 max-md:h-44" />
      </div>
      <div className="flex flex-1 flex-col gap-4">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="min-h-80 flex-1" />
      </div>
    </div>
  );
}
