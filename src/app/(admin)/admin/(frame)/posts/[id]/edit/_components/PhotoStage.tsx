import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";
import type { Size } from "@/lib/validation/images";

// The dark stage with the frame of the photo's space in it, its shape written in a corner.
export function PhotoStage({
  shape,
  className,
  children,
  ...stage
}: { shape: Size } & ComponentProps<"div">) {
  return (
    <div
      className={cn(
        // Lower than a phone held sideways, so the window can be scrolled beside it.
        "relative mx-auto aspect-16/10 w-full max-w-[96svh] overflow-hidden rounded-md bg-neutral-900",
        className,
      )}
      {...stage}
    >
      <div
        className="absolute inset-x-[6%] top-[12%]"
        style={{ aspectRatio: `${shape.width} / ${shape.height}` }}
      >
        {children}
        <div className="pointer-events-none absolute inset-0 rounded-sm outline-2 outline-neutral-950 dark:outline-white">
          <span className="absolute top-2 left-2 rounded-sm bg-neutral-950 px-1.5 py-0.5 type-label-sm text-white">
            {shape.width}:{shape.height}
          </span>
        </div>
      </div>
    </div>
  );
}
