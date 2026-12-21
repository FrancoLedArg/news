"use client";

import { Sorting05Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useQueryStates, type inferParserType } from "nuqs";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { listSearchParams } from "@/utils/listSearchParams";

type Order = inferParserType<typeof listSearchParams.order>;

export function OrderMenu({
  orders,
}: {
  orders: { value: Order; label: string }[];
}) {
  const [{ order }, setParams] = useQueryStates({
    order: listSearchParams.order,
    page: listSearchParams.page,
  });
  const defaultOrder = listSearchParams.order.defaultValue;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            data-active={order !== defaultOrder || undefined}
            className="data-active:border-foreground/32 data-active:bg-selected"
          />
        }
      >
        <HugeiconsIcon
          icon={Sorting05Icon}
          strokeWidth={2}
          data-icon="inline-start"
          aria-hidden
        />
        Ordenar
        {order !== defaultOrder ? (
          <span className="size-1.5 rounded-full bg-foreground" aria-hidden />
        ) : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-44">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Ordenar</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={order}
            onValueChange={(value: Order) =>
              setParams({ order: value, page: null })
            }
          >
            {orders.map(({ value, label }) => (
              <DropdownMenuRadioItem key={value} value={value} closeOnClick>
                {label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
