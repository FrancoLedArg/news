import { Image01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Image from "next/image";

import { cn } from "@/lib/utils";

export function PostCover({
  cover,
  className,
}: {
  cover: { filename: string } | null;
  className?: string;
}) {
  if (cover) {
    return (
      <div
        className={cn(
          "relative aspect-video w-16 shrink-0 overflow-hidden rounded-sm bg-muted",
          className,
        )}
      >
        <Image
          src={`/media/${cover.filename}`}
          alt=""
          fill
          className="object-contain"
        />
      </div>
    );
  }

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
