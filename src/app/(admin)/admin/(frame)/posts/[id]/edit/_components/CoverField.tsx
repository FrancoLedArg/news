"use client";

import { useId, useState } from "react";
import { flushSync } from "react-dom";
import { useController, useFormContext } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldTitle } from "@/components/ui/field";
import { postPhotoShape } from "@/lib/validation/images";
import type { PostValues } from "@/lib/validation/posts";

import { AddPhotoButton } from "./AddPhotoButton";
import { PhotoDialog } from "./PhotoDialog";
import { PhotoFrame } from "./PhotoFrame";

export function CoverField() {
  const id = useId();
  const { control, setFocus } = useFormContext<PostValues>();
  const {
    field: { value: cover, onChange, ref },
  } = useController({ control, name: "cover" });
  const [isOpen, setIsOpen] = useState(false);

  return (
    <PhotoDialog
      isOpen={isOpen}
      setIsOpen={setIsOpen}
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
          <PhotoFrame photo={cover} loading="eager">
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
          </PhotoFrame>
        ) : (
          <DialogTrigger ref={ref} render={<AddPhotoButton />}>
            Agregar foto de portada
          </DialogTrigger>
        )}
      </Field>
    </PhotoDialog>
  );
}
