"use client";

import { Add01Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useId, useLayoutEffect, useState, type ReactNode } from "react";
import {
  useController,
  useFormContext,
  type FieldPathByValue,
  type FieldValues,
} from "react-hook-form";

import { LimitCount } from "@/components/form/LimitCount";
import { SelectPopup, type SelectOption } from "@/components/form/SelectPopup";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Combobox, ComboboxTrigger } from "@/components/ui/combobox";
import { Field, FieldError, FieldTitle } from "@/components/ui/field";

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
  const [isOpen, setIsOpen] = useState(false);
  const { setFocus } = useFormContext<FieldValues>();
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

  // Next hides a page instead of unmounting it, so without this Back brings the picker back open.
  useLayoutEffect(() => () => setIsOpen(false), []);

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
              onClick={() => {
                onChange(pickedValues.filter((item) => item !== option.value));
                // The chip goes, and the focus with it.
                setFocus(name);
              }}
            >
              <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} aria-hidden />
            </Button>
          </Badge>
        ))}
        <Combobox
          multiple
          items={unpicked}
          value={picked}
          // Only adds, so a picked one that the page no longer lists stays.
          onValueChange={(items) =>
            onChange([
              ...new Set([
                ...pickedValues,
                ...items.map((option) => option.value),
              ]),
            ])
          }
          open={isOpen}
          onOpenChange={setIsOpen}
        >
          <ComboboxTrigger
            ref={ref}
            onBlur={onBlur}
            aria-label={addLabel}
            aria-invalid={!!error}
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
          <SelectPopup searchLabel={searchLabel} className="w-64">
            {footer ? <div className="border-t p-1">{footer}</div> : null}
          </SelectPopup>
        </Combobox>
      </div>
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
