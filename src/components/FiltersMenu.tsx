"use client";

import { FilterHorizontalIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export function FiltersMenu({
  count,
  onClear,
  children,
}: {
  count: number;
  onClear: () => void;
  children: ReactNode;
}) {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            data-active={count > 0 || undefined}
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
        {count > 0 ? <Badge>{count}</Badge> : null}
      </PopoverTrigger>
      <PopoverContent
        aria-label="Filtros"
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
            onClick={onClear}
            disabled={count === 0}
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
