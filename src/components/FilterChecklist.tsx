"use client";

import { Search01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useId, useState } from "react";

import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { cn } from "@/lib/utils";
import { slugify } from "@/utils/slugify";

// Several picks; a search narrows a long list.
export function FilterChecklist({
  label,
  options,
  value,
  onValueChange,
  searchLabel,
  className,
}: {
  label: string;
  options: { value: number; label: string }[];
  value: number[];
  onValueChange: (value: number[]) => void;
  searchLabel?: string;
  className?: string;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  // Without accents, capitals or symbols, as the list searches compare.
  const needle = slugify(query);
  const shown = options.filter((option) =>
    slugify(option.label).includes(needle),
  );

  return (
    // A legend sits on the fieldset's edge, past its padding, so the padding goes around it.
    <div className={cn("flex min-h-0 flex-col p-3", className)}>
      <FieldSet className="min-h-0 flex-1 gap-2">
        <FieldLegend className="mb-1 px-2 text-muted-foreground data-[variant=legend]:type-caption">
          {label}
        </FieldLegend>
        {searchLabel ? (
          <InputGroup>
            <InputGroupAddon>
              <HugeiconsIcon icon={Search01Icon} strokeWidth={2} aria-hidden />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              aria-label={searchLabel}
              placeholder={searchLabel}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </InputGroup>
        ) : null}
        <div className="grid min-h-0 flex-1 auto-rows-min grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] overflow-y-auto max-sm:max-h-48">
          {shown.map((option) => (
            <Field
              key={option.value}
              orientation="horizontal"
              className="h-8 rounded-md px-2 hover:bg-accent"
            >
              <Checkbox
                id={`${id}-${option.value}`}
                checked={value.includes(option.value)}
                onCheckedChange={(checked) =>
                  onValueChange(
                    checked
                      ? [...value, option.value]
                      : value.filter((item) => item !== option.value),
                  )
                }
              />
              <FieldLabel
                htmlFor={`${id}-${option.value}`}
                className="truncate text-foreground-soft"
              >
                {option.label}
              </FieldLabel>
            </Field>
          ))}
          {shown.length === 0 ? (
            <p className="col-span-full px-2 py-6 text-center type-body-sm text-muted-foreground">
              Ninguna coincide.
            </p>
          ) : null}
        </div>
      </FieldSet>
    </div>
  );
}
