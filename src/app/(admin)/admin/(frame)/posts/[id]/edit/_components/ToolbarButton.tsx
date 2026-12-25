"use client";

import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import type { ComponentProps } from "react";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function ToolbarButton({
  label,
  icon,
  ...button
}: {
  label: string;
  icon: IconSvgElement;
} & ComponentProps<typeof Button>) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            {...button}
            variant="ghost"
            size="icon-sm"
            // Switched off, it stays among the buttons the arrow keys go through.
            focusableWhenDisabled
            aria-label={label}
          />
        }
      >
        <HugeiconsIcon icon={icon} strokeWidth={2} aria-hidden />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
