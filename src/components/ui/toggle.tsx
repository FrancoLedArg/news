"use client";

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const toggleVariants = cva(
  "group/toggle inline-flex cursor-pointer items-center justify-center gap-2 rounded-md type-label whitespace-nowrap text-foreground-soft transition-[color,background-color,border-color] duration-120 ease-app outline-none select-none hover:not-disabled:bg-accent hover:not-disabled:text-foreground active:not-disabled:bg-pressed disabled:cursor-not-allowed disabled:text-foreground/40 aria-pressed:bg-selected aria-pressed:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-transparent",
        outline:
          "border border-input bg-card shadow-control hover:not-disabled:border-foreground/32",
        segmented:
          "rounded-sm aria-pressed:bg-card aria-pressed:shadow-control aria-pressed:hover:not-disabled:bg-card disabled:aria-pressed:text-foreground/40 dark:aria-pressed:bg-neutral-700 dark:aria-pressed:hover:not-disabled:bg-neutral-700",
      },
      size: {
        default:
          "h-8 min-w-8 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        sm: "h-7 min-w-7 px-2.5 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 min-w-9 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
      },
    },
    compoundVariants: [{ variant: "segmented", className: "h-7 px-3" }],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Toggle({
  className,
  variant = "default",
  size = "default",
  ...props
}: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
  return (
    <TogglePrimitive
      data-slot="toggle"
      className={cn(toggleVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Toggle, toggleVariants };
