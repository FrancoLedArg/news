import { Image01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

import { cn } from "@/lib/utils";

// Every post shows the empty frame until posts get their photo.
export function PostCover({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex aspect-video w-16 shrink-0 items-center justify-center rounded-sm border border-dashed text-muted-foreground",
        className,
      )}
    >
      <HugeiconsIcon
        icon={Image01Icon}
        strokeWidth={2}
        aria-hidden
        className="size-3.5"
      />
    </div>
  );
}
