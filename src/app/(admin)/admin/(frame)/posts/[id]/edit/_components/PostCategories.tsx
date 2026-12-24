"use client";

import { Add01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useFormContext } from "react-hook-form";

import { MultiSelectField } from "@/components/form/MultiSelectField";
import type { SelectOption } from "@/components/form/SelectPopup";
import { NewCategoryDialog } from "@/components/NewCategoryDialog";
import { Button } from "@/components/ui/button";
import { DialogTrigger } from "@/components/ui/dialog";
import { maxCategories, type PostValues } from "@/lib/validation/posts";

export function PostCategories({
  options,
  canCreate,
}: {
  options: SelectOption[];
  canCreate: boolean;
}) {
  const { getValues, setValue } = useFormContext<PostValues>();

  return (
    <NewCategoryDialog
      onCreated={(created) =>
        setValue("categoryIds", [...getValues("categoryIds"), created], {
          shouldDirty: true,
          shouldValidate: true,
        })
      }
    >
      <MultiSelectField<PostValues>
        name="categoryIds"
        label="Categorías"
        options={options}
        limit={maxCategories}
        addLabel="Agregar categoría"
        searchLabel="Buscar una categoría"
        footer={
          canCreate ? (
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
          ) : null
        }
      />
    </NewCategoryDialog>
  );
}
