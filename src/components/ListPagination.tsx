"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { createSerializer } from "nuqs";
import { Fragment } from "react";

import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { listSearchParams } from "@/utils/listSearchParams";

const serialize = createSerializer({ page: listSearchParams.page });

export function ListPagination({
  page: currentPage,
  pageCount,
}: {
  page: number;
  pageCount: number;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const pageHref = (page: number) =>
    serialize(`${pathname}?${searchParams}`, { page });
  // The first, the last, this one and its neighbours, so they fit on a phone.
  const pages = [
    ...new Set([1, currentPage - 1, currentPage, currentPage + 1, pageCount]),
  ].filter((page) => page >= 1 && page <= pageCount);

  return (
    <Pagination className="mx-0 w-auto">
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious
            href={pageHref(Math.max(1, currentPage - 1))}
            aria-disabled={currentPage <= 1 || undefined}
            className="aria-disabled:pointer-events-none aria-disabled:text-foreground/40"
          />
        </PaginationItem>
        {pages.map((page, index) => (
          <Fragment key={page}>
            {page - (pages[index - 1] ?? 0) > 1 ? (
              <PaginationItem>
                <PaginationEllipsis />
              </PaginationItem>
            ) : null}
            <PaginationItem>
              <PaginationLink
                href={pageHref(page)}
                isActive={page === currentPage}
              >
                {page}
              </PaginationLink>
            </PaginationItem>
          </Fragment>
        ))}
        <PaginationItem>
          <PaginationNext
            href={pageHref(Math.min(pageCount, currentPage + 1))}
            aria-disabled={currentPage >= pageCount || undefined}
            className="aria-disabled:pointer-events-none aria-disabled:text-foreground/40"
          />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}
