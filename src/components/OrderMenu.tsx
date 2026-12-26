"use client";

import { Sorting05Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { type SingleParserBuilder, useQueryStates } from "nuqs";
import { useLayoutEffect, useState } from "react";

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

export function OrderMenu<Order extends string>({
  param,
  orders,
}: {
  param: ReturnType<SingleParserBuilder<Order>["withDefault"]>;
  orders: { value: Order; label: string }[];
}) {
  const [{ order }, setParams] = useQueryStates({
    order: param,
    page: listSearchParams.page,
  });
  const defaultOrder = param.defaultValue;
  const [isOpen, setIsOpen] = useState(false);

  // Next hides a page instead of unmounting it, so without this Back brings the menu back open.
  useLayoutEffect(() => () => setIsOpen(false), []);

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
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
