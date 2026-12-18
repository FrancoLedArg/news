"use client";

import { usePathname, useSearchParams } from "next/navigation";

import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";

export function ListPagination({ pageCount }: { pageCount: number }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentPage = Number(searchParams.get("page")) || 1;

  const createPageURL = (pageNumber: number) => {
    const params = new URLSearchParams(searchParams);
    params.set("page", pageNumber.toString());
    return `${pathname}?${params.toString()}`;
  };

  return (
    <Pagination aria-label="Páginas" className="mx-0 w-auto">
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious
            href={createPageURL(currentPage - 1)}
            text="Anterior"
            aria-label="Página anterior"
            aria-disabled={currentPage <= 1 || undefined}
            className="aria-disabled:pointer-events-none aria-disabled:text-foreground/40"
          />
        </PaginationItem>
        {Array.from({ length: pageCount }, (_, i) => i + 1).map((page) => (
          <PaginationItem key={page}>
            <PaginationLink
              href={createPageURL(page)}
              isActive={page === currentPage}
            >
              {page}
            </PaginationLink>
          </PaginationItem>
        ))}
        <PaginationItem>
          <PaginationNext
            href={createPageURL(currentPage + 1)}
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
