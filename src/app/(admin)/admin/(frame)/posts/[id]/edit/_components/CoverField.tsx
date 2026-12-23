"use client";

import { Image01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Image from "next/image";
import { useId } from "react";
import { flushSync } from "react-dom";
import { useController, useFormContext } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldTitle } from "@/components/ui/field";
import { postPhotoShape } from "@/lib/validation/images";
import type { PostValues } from "@/lib/validation/posts";

import { PhotoDialog } from "./PhotoDialog";

export function CoverField() {
  const id = useId();
  const { control, setFocus } = useFormContext<PostValues>();
  const {
    field: { value: cover, onChange, ref },
  } = useController({ control, name: "cover" });

  return (
    <PhotoDialog
      title="Foto de portada"
      shape={postPhotoShape}
      onSaved={onChange}
      finalFocus={() => {
        // Not the button that opened it, which a first photo replaces.
        setFocus("cover");
        return false;
      }}
    >
      <Field aria-labelledby={id}>
        <FieldTitle id={id}>Foto de portada</FieldTitle>
        {cover ? (
          <div className="relative aspect-video overflow-hidden rounded-md bg-muted after:pointer-events-none after:absolute after:inset-0 after:rounded-md after:border after:border-border">
            <Image
              src={`/media/${cover.filename}`}
              alt={cover.alt}
              fill
              loading="eager"
              className="object-contain"
            />
            <div className="absolute end-3 bottom-3 flex gap-2">
              <DialogTrigger
                ref={ref}
                render={<Button variant="outline" size="sm" />}
              >
                Cambiar
              </DialogTrigger>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  // On screen first: this button goes, and the focus with it.
                  flushSync(() => onChange(null));
                  setFocus("cover");
                }}
              >
                Quitar
              </Button>
            </div>
          </div>
        ) : (
          <DialogTrigger
            ref={ref}
            className="flex h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed border-foreground/20 bg-card type-label text-muted-foreground hover:border-foreground/40 hover:text-foreground"
          >
            <HugeiconsIcon
              icon={Image01Icon}
              strokeWidth={1.5}
              aria-hidden
              className="size-6"
            />
            Agregar foto de portada
          </DialogTrigger>
        )}
      </Field>
    </PhotoDialog>
  );
}
