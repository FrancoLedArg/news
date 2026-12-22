"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";

import type { SelectOption } from "@/components/form/MultiSelectField";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { missingToPublish, type PostValues } from "@/lib/validation/posts";

import { PostPanel } from "./PostPanel";
import type { PublishPart } from "./PublishChecklist";

export function PostPanelSheet({
  categoryOptions,
  canCreateCategory,
}: {
  categoryOptions: SelectOption[];
  canCreateCategory: boolean;
}) {
  const { control, setFocus } = useFormContext<PostValues>();
  const [isOpen, setIsOpen] = useState(false);
  const focusOnClose = useRef<PublishPart>(null);
  const categoryIds = useWatch({ control, name: "categoryIds" });
  const missing = useWatch({ control, compute: missingToPublish });
  const pickedNames = categoryOptions
    .filter(({ value }) => categoryIds.includes(value))
    .map(({ label }) => label)
    .join(", ");

  // Next hides a page instead of unmounting it, so without this Back brings the panel back open.
  useLayoutEffect(() => () => setIsOpen(false), []);

  function pick(part: PublishPart) {
    if (part === "categoryIds") {
      setFocus(part);
      return;
    }
    // The open panel keeps the focus inside it, so the field waits until it has closed.
    focusOnClose.current = part;
    setIsOpen(false);
  }

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger
        render={
          <Button variant="outline" className="w-full justify-between gap-4" />
        }
      >
        <span className="truncate">{pickedNames || "Sin categorías"}</span>{" "}
        <span className="text-muted-foreground">
          {missing.length === 0
            ? "Lista para publicar"
            : missing.length === 1
              ? "Falta 1"
              : `Faltan ${missing.length}`}
        </span>
      </SheetTrigger>
      <SheetContent
        side="bottom"
        finalFocus={() => {
          if (!focusOnClose.current) return true;
          setFocus(focusOnClose.current);
          focusOnClose.current = null;
          return false;
        }}
        className="max-h-[85svh] overflow-y-auto p-5"
      >
        <SheetHeader className="p-0">
          <SheetTitle>Detalles de la nota</SheetTitle>
        </SheetHeader>
        <PostPanel
          categoryOptions={categoryOptions}
          canCreateCategory={canCreateCategory}
          onPick={pick}
        />
      </SheetContent>
    </Sheet>
  );
}
