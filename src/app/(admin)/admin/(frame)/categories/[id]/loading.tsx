import { Skeleton } from "@/components/ui/skeleton";

export default function CategoryLoading() {
  return (
    <div className="flex max-w-6xl flex-col gap-8 p-8">
      <div className="flex flex-col gap-4">
        <Skeleton className="h-5 w-48" />
        <div className="flex flex-col gap-1">
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-5 w-96 max-w-full" />
        </div>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Skeleton className="h-104 rounded-xl" />
        <Skeleton className="h-56 rounded-xl lg:col-start-2 lg:row-span-2 lg:row-start-1" />
        <Skeleton className="h-36 rounded-xl" />
      </div>
    </div>
  );
}
