"use client";

import {
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  imageSchema,
  type PhotoValues,
  type SavedImage,
} from "@/lib/validation/images";

import { PhotoForm, type Refusal } from "./PhotoForm";

export function PhotoDialog({
  title,
  onSaved,
  finalFocus,
  children,
}: {
  title: string;
  onSaved: (image: SavedImage) => void;
  children: ReactNode;
} & Pick<ComponentProps<typeof DialogContent>, "finalFocus">) {
  const [isOpen, setIsOpen] = useState(false);
  const upload = useRef<AbortController>(null);

  // Next hides a page instead of unmounting it, so without this Back brings the window back open, and its upload still ends.
  useLayoutEffect(
    () => () => {
      upload.current?.abort();
      setIsOpen(false);
    },
    [],
  );

  async function save(
    file: File,
    { alt }: PhotoValues,
  ): Promise<Refusal | undefined> {
    const { signal } = (upload.current = new AbortController());
    try {
      const response = await fetch(
        `/api/images?${new URLSearchParams({ alt })}`,
        { method: "POST", body: file, signal },
      );
      if (response.status === 401) return "signedOut";
      if (response.status === 413) return "tooBig";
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
        className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-2xl"
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <PhotoForm onSave={save} />
      </DialogContent>
    </Dialog>
  );
}
