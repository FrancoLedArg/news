"use client";

import { Delete02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useLexicalNodeSelection } from "@lexical/react/useLexicalNodeSelection";
import { $getNodeByKey, DELETE_CHARACTER_COMMAND, type NodeKey } from "lexical";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import type { CardType } from "@/lib/validation/postBody";

import { cardKinds } from "../_utils/cardKinds";
import { $selectCard } from "../_utils/cardsExtension";

export function CardFrame({
  nodeKey,
  type,
  children,
}: {
  nodeKey: NodeKey;
  type: CardType;
  children: ReactNode;
}) {
  const [editor] = useLexicalComposerContext();
  const [isSelected] = useLexicalNodeSelection(nodeKey);
  const { label, icon } = cardKinds[type];

  // As the Delete key does with the card selected.
  function remove() {
    editor.update(() => {
      const card = $getNodeByKey(nodeKey);
      if (!card) return;
      $selectCard(card);
      editor.dispatchCommand(DELETE_CHARACTER_COMMAND, false);
    });
    editor.focus();
  }

  return (
    <div
      role="group"
      aria-label={label}
      data-selected={isSelected || undefined}
      // The card someone works in is the one selected: what is inserted next goes after it.
      onFocus={() =>
        editor.update(() => {
          const card = $getNodeByKey(nodeKey);
          if (card) $selectCard(card);
        })
      }
      className="flex flex-col gap-3 rounded-md border bg-muted p-3 type-body select-none has-aria-invalid:border-destructive-edge has-data-missing:border-destructive-edge in-[[contenteditable=true]:focus]:data-selected:border-ring in-[[contenteditable=true]:focus]:data-selected:ring-3 in-[[contenteditable=true]:focus]:data-selected:ring-foreground/8"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 type-label-sm text-muted-foreground">
          <HugeiconsIcon
            icon={icon}
            strokeWidth={2}
            aria-hidden
            className="size-3.5"
          />
          {label}
        </span>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={`Quitar ${label.toLowerCase()}`}
          onClick={remove}
        >
          <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} aria-hidden />
        </Button>
      </div>
      {children}
    </div>
  );
}
