"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { createSerializer } from "nuqs";

import {
  Pagination,
  PaginationContent,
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

  return (
    <Pagination aria-label="Páginas" className="mx-0 w-auto">
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious
            href={pageHref(currentPage - 1)}
            text="Anterior"
            aria-label="Página anterior"
            aria-disabled={currentPage <= 1 || undefined}
            className="aria-disabled:pointer-events-none aria-disabled:text-foreground/40"
          />
        </PaginationItem>
        {Array.from({ length: pageCount }, (_, i) => i + 1).map((page) => (
          <PaginationItem key={page}>
            <PaginationLink
              href={pageHref(page)}
              isActive={page === currentPage}
            >
              {page}
            </PaginationLink>
          </PaginationItem>
        ))}
        <PaginationItem>
          <PaginationNext
            href={pageHref(currentPage + 1)}
            text="Siguiente"
            aria-label="Página siguiente"
            aria-disabled={currentPage >= pageCount || undefined}
            className="aria-disabled:pointer-events-none aria-disabled:text-foreground/40"
          />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}
