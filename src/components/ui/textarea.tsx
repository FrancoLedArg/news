import * as React from "react";
import { cn } from "cn";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content max-h-64 min-h-[76px] w-full resize-none rounded-md border border-input bg-card px-3 py-2 type-label leading-5 text-foreground shadow-control transition-[border-color,box-shadow,background-color] duration-120 ease-app outline-none placeholder:text-muted-foreground read-only:border-transparent read-only:bg-accent read-only:shadow-none hover:not-focus-visible:not-aria-invalid:not-disabled:not-read-only:border-foreground/32 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-foreground/8 disabled:cursor-not-allowed disabled:border-foreground/8 disabled:text-foreground/40 disabled:shadow-none aria-invalid:border-destructive-edge max-md:text-base",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
