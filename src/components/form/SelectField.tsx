"use client";

import { useId } from "react";
import {
  useController,
  type FieldPathByValue,
  type FieldValues,
} from "react-hook-form";

import { SelectPopup, type SelectOption } from "@/components/form/SelectPopup";
import { Button } from "@/components/ui/button";
import {
  Combobox,
  ComboboxTrigger,
  ComboboxValue,
} from "@/components/ui/combobox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";

export function SelectField<T extends FieldValues>({
  name,
  label,
  options,
  placeholder,
  searchLabel,
}: {
  name: FieldPathByValue<T, number | null>;
  label: string;
  options: SelectOption[];
  placeholder: string;
  searchLabel: string;
}) {
  const id = useId();
  const {
    field: { value, onChange, onBlur, ref },
    fieldState: { error },
  } = useController<FieldValues>({ name });
  const picked = options.find((option) => option.value === value) ?? null;

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Combobox
        autoHighlight
        items={options}
        value={picked}
        onValueChange={(option) => onChange(option?.value ?? null)}
      >
        <ComboboxTrigger
          id={id}
          ref={ref}
          onBlur={onBlur}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          render={<Button variant="outline" />}
          className="justify-between px-3 aria-invalid:border-destructive-edge data-placeholder:text-muted-foreground"
        >
          <span className="truncate">
            <ComboboxValue placeholder={placeholder} />
          </span>
        </ComboboxTrigger>
        <SelectPopup
          searchLabel={searchLabel}
          className="min-w-(--anchor-width)"
        />
      </Combobox>
      {error ? <FieldError id={`${id}-error`} errors={[error]} /> : null}
    </Field>
  );
}
