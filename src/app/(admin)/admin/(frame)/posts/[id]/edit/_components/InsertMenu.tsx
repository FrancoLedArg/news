"use client";

import { Add01Icon, ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useExtensionDependency } from "@lexical/react/useExtensionComponent";
import { $create, type Klass, type LexicalEditor } from "lexical";
import { useLayoutEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { CardType } from "@/lib/validation/postBody";

import { cardKinds } from "../_utils/cardKinds";
import { EmbedNode, QuestionNode, QuoteCardNode } from "../_utils/cardNodes";
import {
  CardsExtension,
  insertCardCommand,
  openPhotoCommand,
  type CardNode,
} from "../_utils/cardsExtension";

function insert(node: Klass<CardNode>) {
  return (editor: LexicalEditor) =>
    editor.dispatchCommand(insertCardCommand, () => $create(node));
}

const kinds: { type: CardType; pick: (editor: LexicalEditor) => void }[] = [
  {
    type: "photo",
    pick: (editor) => editor.dispatchCommand(openPhotoCommand, null),
  },
  { type: "embed", pick: insert(EmbedNode) },
  { type: "quote-card", pick: insert(QuoteCardNode) },
  { type: "question", pick: insert(QuestionNode) },
];

export function InsertMenu() {
  const [editor] = useLexicalComposerContext();
  const { takeNewField } = useExtensionDependency(CardsExtension).output;
  const [isOpen, setIsOpen] = useState(false);
  // The Foto window has the focus by the time the menu closes, and `true` would take it back.
  const opensWindow = useRef(false);

  // Next hides a page instead of unmounting it, so without this Back brings the menu back open.
  useLayoutEffect(() => () => setIsOpen(false), []);

  return (
    <DropdownMenu
      open={isOpen}
      onOpenChange={(open) => {
        if (open) opensWindow.current = false;
        setIsOpen(open);
      }}
    >
      <DropdownMenuTrigger render={<Button variant="ghost" size="sm" />}>
        <HugeiconsIcon
          icon={Add01Icon}
          strokeWidth={2}
          data-icon="inline-start"
          aria-hidden
        />
        <span className="max-sm:sr-only">Insertar</span>
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          strokeWidth={2}
          data-icon="inline-end"
          aria-hidden
          className="max-sm:hidden"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="w-52"
        finalFocus={() => takeNewField() || !opensWindow.current}
      >
        {kinds.map(({ type, pick }) => (
          <DropdownMenuItem
            key={type}
            onClick={() => {
              opensWindow.current = type === "photo";
              pick(editor);
            }}
          >
            <HugeiconsIcon
              icon={cardKinds[type].icon}
              strokeWidth={2}
              aria-hidden
            />
            {cardKinds[type].label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
