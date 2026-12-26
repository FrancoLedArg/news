import type { ReactNode } from "react";

import { ListPagination } from "@/components/ListPagination";

export function ListFooter({
  page,
  pageCount,
  children,
}: {
  page: number;
  pageCount: number;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-t bg-muted px-4 py-1.5 type-body-sm text-muted-foreground">
      <p>{children}</p>
      {pageCount > 1 ? (
        <ListPagination page={page} pageCount={pageCount} />
      ) : null}
    </div>
  );
}
