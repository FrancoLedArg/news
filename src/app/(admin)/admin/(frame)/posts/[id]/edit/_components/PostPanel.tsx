"use client";

import type { SelectOption } from "@/components/form/MultiSelectField";

import { PostCategories } from "./PostCategories";
import { PublishChecklist, type PublishPart } from "./PublishChecklist";

export function PostPanel({
  categoryOptions,
  canCreateCategory,
  onPick,
}: {
  categoryOptions: SelectOption[];
  canCreateCategory: boolean;
  onPick: (part: PublishPart) => void;
}) {
  return (
    <div className="flex flex-col gap-8">
      <PostCategories options={categoryOptions} canCreate={canCreateCategory} />
      <PublishChecklist onPick={onPick} />
    </div>
  );
}
