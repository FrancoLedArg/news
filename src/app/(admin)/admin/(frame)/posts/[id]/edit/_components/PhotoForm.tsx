"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Alert02Icon, ImageUpload01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useEffect, useId, useRef, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";

import { TextField } from "@/components/form/TextField";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import {
  imageTypes,
  maxImageBytes,
  photoSchema,
  type PhotoValues,
} from "@/lib/validation/images";
import { requestFailedMessage } from "@/utils/requestFailedMessage";

import { useUnsavedWarning } from "../_hooks/useUnsavedWarning";

import { PhotoPreview } from "./PhotoPreview";

const refusals = {
  tooBig: "La foto pesa más de 15 MB. Elija una más liviana.",
  notAPhoto:
    "El archivo no es una foto JPG, PNG o WebP, o está dañado. Elija otro.",
  signedOut:
    "Su sesión terminó. Entre de nuevo en otra pestaña y vuelva a guardar la foto.",
  failed: requestFailedMessage,
};

export type Refusal = keyof typeof refusals;

const smallWarning =
  "Esta imagen es chica para este espacio y puede verse borrosa.";

const pixels = new Intl.NumberFormat("es-AR");

export function PhotoForm({
  onSave,
}: {
  onSave: (file: File, values: PhotoValues) => Promise<Refusal | undefined>;
}) {
  const formatsId = useId();
  const form = useForm<PhotoValues>({
    defaultValues: { alt: "" },
    resolver: zodResolver(photoSchema),
  });
  const { errors, isSubmitting } = form.formState;
  useUnsavedWarning(isSubmitting);
  const [picked, setPicked] = useState<{
    file: File;
    url: string;
    width: number;
    height: number;
  } | null>(null);
  const [isReading, setIsReading] = useState(false);
  const isClosed = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    isClosed.current = false;
    return () => {
      isClosed.current = true;
    };
  }, []);

  useEffect(
    () => () => {
      if (picked) URL.revokeObjectURL(picked.url);
    },
    [picked],
  );

  // A file dropped beside the area would open in the browser in place of the page.
  useEffect(() => {
    function ignoreFile(event: DragEvent) {
      if (event.defaultPrevented) return;
      if (!event.dataTransfer?.types.includes("Files")) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "none";
    }
    window.addEventListener("dragover", ignoreFile);
    window.addEventListener("drop", ignoreFile);
    return () => {
      window.removeEventListener("dragover", ignoreFile);
      window.removeEventListener("drop", ignoreFile);
    };
  }, []);

  function refuse(refusal: Refusal) {
    form.setError("root.server", {
      type: refusal,
      message: refusals[refusal],
    });
  }

  async function pick(file: File) {
    form.clearErrors("root");
    if (!imageTypes.includes(file.type)) return refuse("notAPhoto");
    if (file.size > maxImageBytes) return refuse("tooBig");

    const url = URL.createObjectURL(file);
    const photo = new Image();
    photo.src = url;
    setIsReading(true);
    const canBeRead = await photo.decode().then(
      () => true,
      () => false,
    );
    setIsReading(false);
    if (isClosed.current || !canBeRead) {
      URL.revokeObjectURL(url);
      if (!canBeRead) refuse("notAPhoto");
      return;
    }

    setPicked({
      file,
      url,
      width: photo.naturalWidth,
      height: photo.naturalHeight,
    });
  }

  const size =
    picked &&
    `${pixels.format(picked.width)} × ${pixels.format(picked.height)}`;
  // Smaller than the cover on the site, 800 × 450, so it would be stretched.
  const isSmall = !!picked && picked.width < 800 && picked.height < 450;

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="flex min-w-0 flex-col gap-4"
        onSubmit={form.handleSubmit(async (values) => {
          if (!picked) return;
          const refusal = await onSave(picked.file, values);
          if (refusal) refuse(refusal);
        })}
      >
        <input
          ref={fileInput}
          type="file"
          accept={imageTypes.join()}
          className="hidden"
          onChange={(event) => {
            const [file] = event.target.files ?? [];
            // Lets the same file be picked again.
            event.target.value = "";
            if (file) void pick(file);
          }}
        />
        {/* Always there, because a screen reader only announces what changes in it. */}
        <p role="status" className="sr-only">
          {picked ? `${picked.file.name}, ${size}. ` : null}
          {isSmall ? smallWarning : null}
        </p>
        {picked ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 sm:flex-nowrap">
              <p className="flex min-w-0 type-body text-foreground-soft">
                <span className="truncate">{picked.file.name}</span>
                <span className="shrink-0 whitespace-pre">
                  {` · `}
                  <span>{size}</span>
                </span>
              </p>
              <Button
                variant="outline"
                focusableWhenDisabled
                disabled={isReading || isSubmitting}
                onClick={() => fileInput.current?.click()}
              >
                Cambiar archivo
              </Button>
            </div>
            <PhotoPreview url={picked.url} />
            <p className="type-body-sm text-muted-foreground">
              Se ve entera; el sitio llena el resto con gris.
            </p>
            {isSmall ? (
              <p className="flex items-center gap-2 rounded-md border border-destructive-edge bg-destructive-wash px-3 py-2 type-body-sm text-destructive">
                <HugeiconsIcon
                  icon={Alert02Icon}
                  strokeWidth={2}
                  aria-hidden
                  className="size-4 shrink-0"
                />
                {smallWarning}
              </p>
            ) : null}
            <TextField<PhotoValues>
              name="alt"
              label="Descripción"
              hint="Para quien no puede ver la foto"
              autoComplete="off"
              autoFocus
              // Sent already, so what is written now would be lost.
              readOnly={isSubmitting}
            />
          </>
        ) : (
          <div
            className="flex aspect-video flex-col items-center justify-center gap-3 rounded-md border border-dashed border-foreground/20 bg-card"
            onDragOver={(event) => {
              if (!event.dataTransfer.types.includes("Files")) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = "copy";
            }}
            onDrop={(event) => {
              const [file] = event.dataTransfer.files;
              if (!file) return;
              event.preventDefault();
              if (!isReading) void pick(file);
            }}
          >
            <HugeiconsIcon
              icon={ImageUpload01Icon}
              strokeWidth={1.5}
              aria-hidden
              className="size-8 text-muted-foreground"
            />
            <p className="type-label">Arrastre una foto aquí</p>
            <Button
              variant="outline"
              focusableWhenDisabled
              disabled={isReading}
              aria-describedby={formatsId}
              onClick={() => fileInput.current?.click()}
            >
              Elegir archivo
            </Button>
            <p id={formatsId} className="type-body-sm text-muted-foreground">
              JPG, PNG o WebP · hasta 15 MB
            </p>
          </div>
        )}
        <FieldError errors={[errors.root?.server]} />
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            Cancelar
          </DialogClose>
          <Button
            type="submit"
            focusableWhenDisabled={isSubmitting}
            disabled={!picked || isReading || isSubmitting}
          >
            {isSubmitting ? <Spinner data-icon="inline-start" /> : null}
            Guardar
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}
