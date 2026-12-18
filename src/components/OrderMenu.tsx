"use client";

import { Sorting05Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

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

export function OrderMenu({
  orders,
}: {
  orders: { value: string; label: string }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const defaultOrder = orders[0]?.value;
  const order = searchParams.get("order") ?? defaultOrder;

  function createQueryString(name: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set(name, value);
    params.delete("page");
    return params.toString();
  }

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
            onValueChange={(value: string) =>
              router.push(pathname + "?" + createQueryString("order", value))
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
