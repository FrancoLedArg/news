"use client";

import { Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

import { FieldLegend, FieldSet } from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

// One choice among a few, or none: `allLabel` gives null.
export function FilterChoice<Value extends string>({
  label,
  allLabel,
  options,
  value,
  onValueChange,
}: {
  label: string;
  allLabel: string;
  options: { value: Value; label: string }[];
  value: Value | null;
  onValueChange: (value: Value | null) => void;
}) {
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
          value={[value ?? "all"]}
          onValueChange={([choice]) => {
            if (!choice) return;
            onValueChange(
              options.find((option) => option.value === choice)?.value ?? null,
            );
          }}
        >
          {[{ value: "all", label: allLabel }, ...options].map((option) => (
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
