"use client";

import { CheckmarkCircle02Icon, CircleIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useId } from "react";
import { useFormContext, useWatch } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { missingToPublish, type PostValues } from "@/lib/validation/posts";

const parts = [
  { name: "title", label: "Título" },
  { name: "summary", label: "Bajada" },
  { name: "categoryIds", label: "Una categoría" },
] as const;

export type PublishPart = (typeof parts)[number]["name"];

export function PublishChecklist({
  onPick,
}: {
  onPick: (part: PublishPart) => void;
}) {
  const headingId = useId();
  const { control } = useFormContext<PostValues>();
  const missing = useWatch({ control, compute: missingToPublish });

  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={headingId} className="type-label">
          Para publicar
        </h2>
        <span className="type-body-sm text-muted-foreground">
          {missing.length === 0
            ? "Lista"
            : missing.length === 1
              ? "Falta 1"
              : `Faltan ${missing.length}`}
        </span>
      </div>
      <ul aria-labelledby={headingId} className="-mx-2 flex flex-col">
        {parts.map(({ name, label }) => (
          <li key={name}>
            <Button
              variant="ghost"
              className={cn(
                "w-full justify-start px-2 type-body",
                !missing.includes(name) && "text-muted-foreground",
              )}
              onClick={() => onPick(name)}
            >
              <HugeiconsIcon
                icon={
                  missing.includes(name) ? CircleIcon : CheckmarkCircle02Icon
                }
                strokeWidth={2}
                aria-hidden
                className={cn(missing.includes(name) && "text-foreground/40")}
              />
              <span>
                {label}{" "}
                <span className="sr-only">
                  {missing.includes(name) ? "(falta)" : "(listo)"}
                </span>
              </span>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
