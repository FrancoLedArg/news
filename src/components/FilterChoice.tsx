"use client";

import { Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { FieldLegend, FieldSet } from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

// One choice among a few; the first is the default and leaves the URL without the param.
export function FilterChoice({
  param,
  label,
  options,
}: {
  param: string;
  label: string;
  options: { value: string; label: string }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const defaultValue = options[0]?.value;
  const value = searchParams.get(param) ?? defaultValue;

  function choose(choice: string) {
    const next = new URLSearchParams(searchParams);
    next.delete("page");
    if (choice === defaultValue) {
      next.delete(param);
    } else {
      next.set(param, choice);
    }
    router.replace(next.size > 0 ? `${pathname}?${next}` : pathname);
  }

  return (
    // A legend sits on the fieldset's edge, past its padding, so the padding goes around it.
    <div className="p-3 sm:w-44">
      <FieldSet className="gap-1">
        <FieldLegend className="mb-1 px-2 text-muted-foreground data-[variant=legend]:type-caption">
          {label}
        </FieldLegend>
        <ToggleGroup
          orientation="vertical"
          spacing={1}
          className="w-full"
          value={value ? [value] : []}
          onValueChange={([choice]) => {
            if (choice) choose(choice);
          }}
        >
          {options.map((option) => (
            <ToggleGroupItem
              key={option.value}
              value={option.value}
              className="justify-between px-2"
            >
              {option.label}
              <HugeiconsIcon
                icon={Tick02Icon}
                strokeWidth={2}
                aria-hidden
                className="invisible group-aria-pressed/toggle:visible"
              />
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </FieldSet>
    </div>
  );
}
