"use client";

import {
  Add01Icon,
  Cancel01Icon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useId } from "react";
import { useController } from "react-hook-form";

import { LimitCount } from "@/components/LimitCount";
import { NewCategoryDialog } from "@/components/NewCategoryDialog";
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
import { DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldError, FieldTitle } from "@/components/ui/field";
import { InputGroupAddon } from "@/components/ui/input-group";
import { maxCategories, type PostValues } from "@/lib/validation/posts";

export type CategoryOption = { value: number; label: string };

export function CategoriesField({
  options,
  canCreate,
}: {
  options: CategoryOption[];
  canCreate: boolean;
}) {
  const id = useId();
  const {
    field: { value: pickedIds, onChange, onBlur, ref },
    fieldState: { error },
  } = useController<PostValues, "categoryIds">({ name: "categoryIds" });
  const picked = options.filter(({ value }) => pickedIds.includes(value));
  const unpicked = options.filter(({ value }) => !pickedIds.includes(value));

  return (
    <Field data-invalid={!!error} aria-labelledby={`${id}-label`}>
      <div className="flex items-baseline justify-between gap-3">
        <FieldTitle id={`${id}-label`}>Categorías</FieldTitle>
        <LimitCount
          id={`${id}-count`}
          count={pickedIds.length}
          limit={maxCategories}
        />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {picked.map(({ value, label }) => (
          <Badge
            key={value}
            variant="outline"
            className="h-6 max-w-full bg-card ps-2 pe-1"
          >
            <span className="truncate">{label}</span>
            <Button
              variant="ghost"
              size="icon-xs"
              className="size-3 text-muted-foreground"
              aria-label={`Quitar ${label}`}
              onClick={() =>
                onChange(pickedIds.filter((item) => item !== value))
              }
            >
              <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} aria-hidden />
            </Button>
          </Badge>
        ))}
        <NewCategoryDialog
          onCreated={(created) => onChange([...pickedIds, created])}
        >
          <Combobox
            multiple
            items={unpicked}
            value={picked}
            onValueChange={(items) => onChange(items.map(({ value }) => value))}
          >
            <ComboboxTrigger
              ref={ref}
              onBlur={onBlur}
              aria-label="Agregar categoría"
              aria-describedby={
                error ? `${id}-count ${id}-error` : `${id}-count`
              }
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
                aria-label="Buscar una categoría"
                placeholder="Buscar una categoría"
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
                {(option: CategoryOption) => (
                  <ComboboxItem key={option.value} value={option}>
                    {option.label}
                  </ComboboxItem>
                )}
              </ComboboxList>
              {canCreate ? (
                <div className="border-t p-1">
                  <DialogTrigger
                    render={
                      <Button
                        variant="ghost"
                        className="w-full justify-start px-2 has-data-[icon=inline-start]:ps-2"
                      />
                    }
                  >
                    <HugeiconsIcon
                      icon={Add01Icon}
                      strokeWidth={2}
                      data-icon="inline-start"
                      aria-hidden
                    />
                    Nueva categoría
                  </DialogTrigger>
                </div>
              ) : null}
            </ComboboxContent>
          </Combobox>
        </NewCategoryDialog>
      </div>
      {error ? <FieldError id={`${id}-error`} errors={[error]} /> : null}
    </Field>
  );
}
