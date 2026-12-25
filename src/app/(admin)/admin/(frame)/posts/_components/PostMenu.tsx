"use client";

import {
  Delete02Icon,
  LinkSquare02Icon,
  MoreHorizontalIcon,
  UnavailableIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useLayoutEffect, useState, type ReactNode } from "react";

import { DropdownMenuLinkItem } from "@/components/DropdownMenuLinkItem";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";

import type { WaitingFor } from "../_hooks/usePostActions";

// Each item is here only when the page gives what it needs.
export function PostMenu({
  siteUrl,
  onUnpublish,
  onTrash,
  waitingFor,
  children,
}: {
  siteUrl: string | null;
  onUnpublish?: () => void;
  onTrash?: () => void;
  waitingFor: WaitingFor;
  children?: ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);

  // Next hides a page instead of unmounting it, so without this Back brings the menu back open.
  useLayoutEffect(() => () => setIsOpen(false), []);

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger
        disabled={waitingFor !== null}
        render={
          <Button
            variant="outline"
            size="icon"
            focusableWhenDisabled
            aria-label="Más acciones"
          />
        }
      >
        {waitingFor === "unpublish" || waitingFor === "trash" ? (
          <Spinner />
        ) : (
          <HugeiconsIcon icon={MoreHorizontalIcon} strokeWidth={2} />
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {siteUrl ? (
          <DropdownMenuLinkItem
            href={siteUrl}
            target="_blank"
            rel="noopener noreferrer"
            closeOnClick
          >
            <HugeiconsIcon
              icon={LinkSquare02Icon}
              strokeWidth={2}
              aria-hidden
            />
            Ver en el sitio
          </DropdownMenuLinkItem>
        ) : null}
        {children}
        {onUnpublish ? (
          <DropdownMenuItem onClick={() => onUnpublish()}>
            <HugeiconsIcon icon={UnavailableIcon} strokeWidth={2} aria-hidden />
            Despublicar
          </DropdownMenuItem>
        ) : null}
        {siteUrl && onTrash ? <DropdownMenuSeparator /> : null}
        {onTrash ? (
          <DropdownMenuItem variant="destructive" onClick={() => onTrash()}>
            <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} aria-hidden />
            Eliminar
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
