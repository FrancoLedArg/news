import { cn } from "cn";
import { HugeiconsIcon } from "@hugeicons/react";
import { Loading03Icon } from "@hugeicons/core-free-icons";

// Changed from shadcn's: its Hugeicons version fails the type check, and a spinning SVG should spin inside a wrapper.
function Spinner({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="spinner"
      role="status"
      aria-label="Loading"
      className={cn("inline-flex size-4 animate-spin", className)}
      {...props}
    >
      <HugeiconsIcon
        icon={Loading03Icon}
        strokeWidth={2}
        className="size-full"
      />
    </span>
  );
}

export { Spinner };
