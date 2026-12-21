"use client";

import { FilterHorizontalIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export function FiltersMenu({
  params,
  children,
}: {
  params: string[];
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const active = params.reduce(
    (count, name) => count + searchParams.getAll(name).length,
    0,
  );

  function clearFilters() {
    const next = new URLSearchParams(searchParams);
    for (const name of [...params, "page"]) next.delete(name);
    router.replace(next.size > 0 ? `${pathname}?${next}` : pathname);
  }

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            data-active={active > 0 || undefined}
            className="data-active:border-foreground/32 data-active:bg-selected"
          />
        }
      >
        <HugeiconsIcon
          icon={FilterHorizontalIcon}
          strokeWidth={2}
          data-icon="inline-start"
          aria-hidden
        />
        <span className="max-sm:sr-only">Filtros</span>
        {active > 0 ? <Badge>{active}</Badge> : null}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-auto max-w-[calc(100vw-2rem)] gap-0 p-0 max-sm:max-h-[70svh] max-sm:w-[calc(100vw-2rem)] max-sm:overflow-y-auto"
      >
        <div className="flex *:not-first:border-rule max-sm:flex-col max-sm:*:not-first:border-t sm:h-96 sm:*:not-first:border-s">
          {children}
        </div>
        <div className="flex h-11 items-center justify-between gap-4 border-t bg-muted px-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={clearFilters}
            disabled={active === 0}
          >
            Quitar los filtros
          </Button>
          <span className="type-body-sm text-muted-foreground">
            Se aplican al elegir
          </span>
        </div>
      </PopoverContent>
    </Popover>
  );
}
