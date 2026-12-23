"use client";

import { ArrowDown01Icon, ParagraphIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $createHeadingNode } from "@lexical/rich-text";
import { $setBlocksType } from "@lexical/selection";
import { $createParagraphNode, $getSelection, type ElementNode } from "lexical";
import { useLayoutEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function BlockMenu({
  isSubtitle,
  disabled,
}: {
  isSubtitle: boolean;
  disabled: boolean;
}) {
  const [editor] = useLexicalComposerContext();
  const [isOpen, setIsOpen] = useState(false);

  // Next hides a page instead of unmounting it, so without this Back brings the menu back open.
  useLayoutEffect(() => () => setIsOpen(false), []);

  function change($createBlock: () => ElementNode) {
    editor.focus(() =>
      editor.update(() => $setBlocksType($getSelection(), $createBlock)),
    );
  }

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger
        disabled={disabled}
        render={<Button variant="ghost" size="sm" focusableWhenDisabled />}
      >
        <HugeiconsIcon
          icon={ParagraphIcon}
          strokeWidth={2}
          data-icon="inline-start"
          aria-hidden
          className="sm:hidden"
        />
        <span className="max-sm:sr-only">
          {isSubtitle ? "Subtítulo" : "Párrafo"}
        </span>
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          strokeWidth={2}
          data-icon="inline-end"
          aria-hidden
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-44">
        <DropdownMenuItem onClick={() => change($createParagraphNode)}>
          Párrafo
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => change(() => $createHeadingNode("h2"))}
        >
          Subtítulo
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
