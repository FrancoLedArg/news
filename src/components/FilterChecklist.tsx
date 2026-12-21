"use client";

import { Search01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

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

// Several picks, each a repeat of the param in the URL; a search narrows a long list.
export function FilterChecklist({
  param,
  label,
  options,
  searchLabel,
  className,
}: {
  param: string;
  label: string;
  options: { value: string; label: string }[];
  searchLabel?: string;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState("");
  const picked = searchParams.getAll(param);
  // Without accents, capitals or symbols, as the list searches compare.
  const needle = slugify(query);
  const shown = options.filter((option) =>
    slugify(option.label).includes(needle),
  );

  function toggle(value: string, checked: boolean) {
    const next = new URLSearchParams(searchParams);
    next.delete("page");
    next.delete(param);
    const values = checked
      ? [...picked, value]
      : picked.filter((item) => item !== value);
    for (const item of values) next.append(param, item);
    router.replace(next.size > 0 ? `${pathname}?${next}` : pathname);
  }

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
                id={`${param}-${option.value}`}
                checked={picked.includes(option.value)}
                onCheckedChange={(checked) => toggle(option.value, checked)}
              />
              <FieldLabel
                htmlFor={`${param}-${option.value}`}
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
