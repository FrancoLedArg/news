import { Image01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ComponentProps } from "react";

// The place of a photo that is not there yet.
export function AddPhotoButton({
  children,
  ...button
}: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className="flex h-40 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed border-foreground/20 bg-card type-label text-muted-foreground hover:border-foreground/40 hover:text-foreground data-missing:border-destructive-edge"
      {...button}
    >
      <HugeiconsIcon
        icon={Image01Icon}
        strokeWidth={1.5}
        aria-hidden
        className="size-6"
      />
      {children}
    </button>
  );
}
