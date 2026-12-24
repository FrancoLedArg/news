"use client";

import { useWatch } from "react-hook-form";

import { SelectField } from "@/components/form/SelectField";
import type { SelectOption } from "@/components/form/SelectPopup";
import type { getCategoryUse } from "@/data/categories";
import type { DeleteCategoryValues } from "@/lib/validation/categories";

export type CategoryUse = Awaited<ReturnType<typeof getCategoryUse>>;

export function MovePostsFields({
  name,
  slug,
  use: { postCount, alreadyIn },
  others,
}: {
  name: string;
  slug: string;
  use: CategoryUse;
  others: SelectOption[];
}) {
  const moveToId = useWatch<DeleteCategoryValues, "moveToId">({
    name: "moveToId",
  });
  const target = others.find((option) => option.value === moveToId);
  const staying = target ? (alreadyIn[target.value] ?? 0) : 0;
  const moving = postCount - staying;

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
            {moving > 0 ? (
              <p>
                {moving === 1 ? "1 nota pasa" : `${moving} notas pasan`} a{" "}
                {target.label}.
              </p>
            ) : null}
            {staying > 0 ? (
              <p>
                {staying === 1 ? "1 ya está" : `${staying} ya están`} en{" "}
                {target.label}: solo {staying === 1 ? "pierde" : "pierden"}{" "}
                {name}.
              </p>
            ) : null}
            <p>
              La dirección /category/{slug} pasa a llevar a {target.label}.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
