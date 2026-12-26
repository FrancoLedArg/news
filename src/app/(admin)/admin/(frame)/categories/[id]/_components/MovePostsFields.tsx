"use client";

import { useWatch } from "react-hook-form";

import { SelectField } from "@/components/form/SelectField";
import type { SelectOption } from "@/components/form/SelectPopup";
import type { DeleteCategoryValues } from "@/lib/validation/categories";

export function MovePostsFields({
  name,
  slug,
  others,
}: {
  name: string;
  slug: string;
  others: SelectOption[];
}) {
  const moveToId = useWatch<DeleteCategoryValues, "moveToId">({
    name: "moveToId",
  });
  const target = others.find((option) => option.value === moveToId);

  return (
    <div>
      <SelectField<DeleteCategoryValues>
        name="moveToId"
        label="Pasar las notas a"
        options={others}
        placeholder="Elija una categoría"
        searchLabel="Buscar una categoría"
      />
      {/* Mounted also while empty, so a screen reader hears what appears in it. */}
      <div role="status" className="type-body-sm text-foreground-soft">
        {target ? (
          <div className="flex flex-col gap-1 pt-3">
            <p>
              Las notas pasan a {target.label}. Las que ya están ahí solo
              pierden {name}.
            </p>
            <p>
              La dirección /category/{slug} pasa a llevar a {target.label}.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
