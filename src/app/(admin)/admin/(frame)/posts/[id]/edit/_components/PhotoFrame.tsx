import Image from "next/image";
import type { ReactNode } from "react";

import type { SavedImage } from "@/lib/validation/images";

// A saved photo in the shape of its space, with its buttons over it.
export function PhotoFrame({
  photo,
  loading,
  children,
}: {
  photo: SavedImage;
  loading?: "eager";
  children: ReactNode;
}) {
  return (
    <div className="relative aspect-video overflow-hidden rounded-md bg-muted after:pointer-events-none after:absolute after:inset-0 after:rounded-md after:border after:border-border">
      <Image
        src={`/media/${photo.filename}`}
        alt={photo.alt}
        fill
        loading={loading}
        className="object-contain"
      />
      <div className="absolute end-3 bottom-3 flex gap-2">{children}</div>
    </div>
  );
}
