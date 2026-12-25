"use client";

import {
  useLayoutEffect,
  useRef,
  type ComponentProps,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  imageSchema,
  type SavedImage,
  type Size,
} from "@/lib/validation/images";

import type { CropPixels } from "../_utils/cropBox";

import { PhotoForm, type Refusal } from "./PhotoForm";

export function PhotoDialog({
  isOpen,
  setIsOpen,
  title,
  shape,
  onSaved,
  finalFocus,
  children,
}: {
  isOpen: boolean;
  setIsOpen: Dispatch<SetStateAction<boolean>>;
  title: string;
  shape: Size;
  onSaved: (image: SavedImage) => void;
  children?: ReactNode;
} & Pick<ComponentProps<typeof DialogContent>, "finalFocus">) {
  const upload = useRef<AbortController>(null);

  // Next hides a page instead of unmounting it, so without this Back brings the window back open, and its upload still ends.
  useLayoutEffect(
    () => () => {
      upload.current?.abort();
      setIsOpen(false);
    },
    [setIsOpen],
  );

  async function save(
    file: File,
    alt: string,
    crop: CropPixels | null,
  ): Promise<Refusal | undefined> {
    const { signal } = (upload.current = new AbortController());
    const query = new URLSearchParams({ alt });
    for (const [name, pixels] of Object.entries(crop ?? {})) {
      query.set(name, String(pixels));
    }
    try {
      const response = await fetch(`/api/images?${query}`, {
        method: "POST",
        body: file,
        signal,
      });
      if (response.status === 401) return "signedOut";
      if (response.status === 413) return "tooBig";
      if (response.status === 415) return "notCroppable";
      if (response.status === 422) return "notAPhoto";
      if (!response.ok) return "failed";
      onSaved(imageSchema.parse(await response.json()));
      setIsOpen(false);
    } catch {
      if (!signal.aborted) return "failed";
    }
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        // Closing the window gives up on the photo, also while it is on its way.
        if (!open) upload.current?.abort();
        setIsOpen(open);
      }}
    >
      {children}
      <DialogContent
        finalFocus={finalFocus}
        // With a photo it hangs from its top, so what comes and goes under the zoom never moves the buttons.
        className="max-h-[calc(100svh-2rem)] overflow-y-auto [--top:max(1rem,calc(50svh-18rem))] has-data-picked:top-(--top) has-data-picked:max-h-[calc(100svh-var(--top)-1rem)] has-data-picked:translate-y-0 sm:max-w-2xl sm:[--top:max(1rem,calc(50svh-21.5rem))]"
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <PhotoForm shape={shape} onSave={save} />
      </DialogContent>
    </Dialog>
  );
}
