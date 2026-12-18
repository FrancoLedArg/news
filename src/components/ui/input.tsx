import * as React from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";
import { cn } from "cn";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-8 w-full min-w-0 rounded-md border border-input bg-card px-3 type-label text-foreground shadow-control transition-[border-color,box-shadow,background-color] duration-120 ease-app outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:type-label file:text-foreground placeholder:text-muted-foreground read-only:border-transparent read-only:bg-accent read-only:shadow-none hover:not-focus-visible:not-aria-invalid:not-disabled:not-read-only:border-foreground/32 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-foreground/8 disabled:cursor-not-allowed disabled:border-foreground/8 disabled:text-foreground/40 disabled:shadow-none aria-invalid:border-destructive-edge max-md:text-base",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
