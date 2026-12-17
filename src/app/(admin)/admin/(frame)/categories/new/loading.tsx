import { Skeleton } from "@/components/ui/skeleton";

export default function NewCategoryLoading() {
  return (
    <div className="flex max-w-6xl flex-col gap-8 p-8">
      <div className="flex flex-col gap-4">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-9 w-64" />
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Skeleton className="h-104 rounded-xl" />
      </div>
    </div>
  );
}
