"use client";

import {
  CategoriesField,
  type CategoryOption,
} from "@/components/CategoriesField";

import { PublishChecklist, type PublishPart } from "./PublishChecklist";

export function PostPanel({
  categoryOptions,
  canCreateCategory,
  onPick,
}: {
  categoryOptions: CategoryOption[];
  canCreateCategory: boolean;
  onPick: (part: PublishPart) => void;
}) {
  return (
    <div className="flex flex-col gap-8">
      <CategoriesField
        options={categoryOptions}
        canCreate={canCreateCategory}
      />
      <PublishChecklist onPick={onPick} />
    </div>
  );
}
