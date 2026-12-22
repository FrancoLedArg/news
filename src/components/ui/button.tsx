import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const buttonVariants = cva(
  "group/button relative inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md border border-transparent bg-clip-padding whitespace-nowrap transition-[color,background-color,border-color,box-shadow,outline-color,scale,filter] duration-120 ease-app outline-none select-none active:not-data-disabled:scale-[0.98] active:duration-60 data-disabled:cursor-not-allowed aria-busy:cursor-progress motion-reduce:active:scale-100 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-linear-to-b from-[color-mix(in_oklab,var(--primary)_84%,white)] to-[color-mix(in_oklab,var(--primary)_94%,black)] text-primary-foreground shadow-primary hover:not-data-disabled:brightness-110 active:not-data-disabled:shadow-primary-pressed data-disabled:opacity-40 data-disabled:shadow-none",
        outline:
          "border-input bg-card text-foreground shadow-control hover:not-data-disabled:border-foreground/32 hover:not-data-disabled:bg-linear-to-b hover:not-data-disabled:from-foreground/3 hover:not-data-disabled:to-foreground/3 active:not-data-disabled:shadow-pressed aria-expanded:border-foreground/32 data-disabled:border-foreground/8 data-disabled:text-foreground/40 data-disabled:shadow-none",
        secondary:
          "bg-secondary text-secondary-foreground hover:not-data-disabled:bg-pressed aria-expanded:bg-pressed data-disabled:text-foreground/40",
        ghost:
          "text-foreground hover:not-data-disabled:bg-accent active:not-data-disabled:bg-pressed aria-expanded:bg-accent aria-pressed:bg-selected data-disabled:text-foreground/40",
        destructive:
          "border-destructive-edge bg-card text-destructive shadow-control hover:not-data-disabled:border-destructive active:not-data-disabled:shadow-pressed data-disabled:border-foreground/8 data-disabled:text-foreground/40 data-disabled:shadow-none",
        link: "text-primary underline-offset-4 hover:underline data-disabled:text-foreground/40",
      },
      size: {
        default:
          "h-8 gap-2 px-4 type-label has-data-[icon=inline-end]:pe-3 has-data-[icon=inline-start]:ps-3",
        xs: "h-6 gap-1 px-2 type-label-sm has-data-[icon=inline-end]:pe-1.5 has-data-[icon=inline-start]:ps-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1.5 px-3 type-label has-data-[icon=inline-end]:pe-2 has-data-[icon=inline-start]:ps-2 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 gap-2 px-4 type-label has-data-[icon=inline-end]:pe-3 has-data-[icon=inline-start]:ps-3",
        icon: "size-8 type-label",
        "icon-xs": "size-6 type-label-sm [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-7 type-label",
        "icon-lg": "size-9 type-label",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
