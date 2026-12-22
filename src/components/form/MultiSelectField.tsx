"use client";

import {
  Add01Icon,
  Cancel01Icon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useId, type ReactNode } from "react";
import {
  useController,
  type FieldPathByValue,
  type FieldValues,
} from "react-hook-form";

import { LimitCount } from "@/components/form/LimitCount";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from "@/components/ui/combobox";
import { Field, FieldError, FieldTitle } from "@/components/ui/field";
import { InputGroupAddon } from "@/components/ui/input-group";

export type SelectOption = { value: number; label: string };

export function MultiSelectField<T extends FieldValues>({
  name,
  label,
  options,
  limit,
  addLabel,
  searchLabel,
  footer,
}: {
  name: FieldPathByValue<T, number[]>;
  label: string;
  options: SelectOption[];
  limit: number;
  addLabel: string;
  searchLabel: string;
  footer?: ReactNode;
}) {
  const id = useId();
  const {
    field: { value, onChange, onBlur, ref },
    fieldState: { error },
  } = useController<FieldValues>({ name });
  const pickedValues: number[] = value;
  const picked = options.filter((option) =>
    pickedValues.includes(option.value),
  );
  const unpicked = options.filter(
    (option) => !pickedValues.includes(option.value),
  );

  return (
    <Field data-invalid={!!error} aria-labelledby={`${id}-label`}>
      <div className="flex items-baseline justify-between gap-3">
        <FieldTitle id={`${id}-label`}>{label}</FieldTitle>
        <LimitCount
          id={`${id}-count`}
          count={pickedValues.length}
          limit={limit}
        />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {picked.map((option) => (
          <Badge
            key={option.value}
            variant="outline"
            className="h-6 max-w-full bg-card ps-2 pe-1"
          >
            <span className="truncate">{option.label}</span>
            <Button
              variant="ghost"
              size="icon-xs"
              className="size-3 text-muted-foreground"
              aria-label={`Quitar ${option.label}`}
              onClick={() =>
                onChange(pickedValues.filter((item) => item !== option.value))
              }
            >
              <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} aria-hidden />
            </Button>
          </Badge>
        ))}
        <Combobox
          multiple
          items={unpicked}
          value={picked}
          onValueChange={(items) =>
            onChange(items.map((option) => option.value))
          }
        >
          <ComboboxTrigger
            ref={ref}
            onBlur={onBlur}
            aria-label={addLabel}
            aria-describedby={error ? `${id}-count ${id}-error` : `${id}-count`}
            render={<Button variant="outline" size="xs" />}
            className="[&>svg:last-child]:hidden"
          >
            <HugeiconsIcon
              icon={Add01Icon}
              strokeWidth={2}
              data-icon="inline-start"
              aria-hidden
              className="size-3"
            />
            Agregar
          </ComboboxTrigger>
          <ComboboxContent className="w-64">
            <ComboboxInput
              showTrigger={false}
              aria-label={searchLabel}
              placeholder={searchLabel}
            >
              <InputGroupAddon>
                <HugeiconsIcon
                  icon={Search01Icon}
                  strokeWidth={2}
                  aria-hidden
                />
              </InputGroupAddon>
            </ComboboxInput>
            <ComboboxEmpty>Ninguna coincide.</ComboboxEmpty>
            <ComboboxList>
              {(option: SelectOption) => (
                <ComboboxItem key={option.value} value={option}>
                  {option.label}
                </ComboboxItem>
              )}
            </ComboboxList>
            {footer ? <div className="border-t p-1">{footer}</div> : null}
          </ComboboxContent>
        </Combobox>
      </div>
      {error ? <FieldError id={`${id}-error`} errors={[error]} /> : null}
    </Field>
  );
}
