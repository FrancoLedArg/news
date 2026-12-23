"use client";

import { Add01Icon, ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useExtensionDependency } from "@lexical/react/useExtensionComponent";
import type { Klass } from "lexical";
import { useLayoutEffect, useState } from "react";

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
  type CardNode,
} from "../_utils/cardsExtension";

const kinds: { type: CardType; node: Klass<CardNode> }[] = [
  { type: "embed", node: EmbedNode },
  { type: "quote-card", node: QuoteCardNode },
  { type: "question", node: QuestionNode },
];

export function InsertMenu() {
  const [editor] = useLexicalComposerContext();
  const { takeNewField } = useExtensionDependency(CardsExtension).output;
  const [isOpen, setIsOpen] = useState(false);

  // Next hides a page instead of unmounting it, so without this Back brings the menu back open.
  useLayoutEffect(() => () => setIsOpen(false), []);

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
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
        finalFocus={() => takeNewField() || true}
      >
        {kinds.map(({ type, node }) => (
          <DropdownMenuItem
            key={type}
            onClick={() => editor.dispatchCommand(insertCardCommand, node)}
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
