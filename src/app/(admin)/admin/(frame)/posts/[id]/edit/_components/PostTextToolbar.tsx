"use client";

import {
  LeftToRightListBulletIcon,
  LeftToRightListNumberIcon,
  Redo02Icon,
  TextBoldIcon,
  TextItalicIcon,
  Undo02Icon,
} from "@hugeicons/core-free-icons";
import { HistoryExtension } from "@lexical/history";
import {
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_UNORDERED_LIST_COMMAND,
  REMOVE_LIST_COMMAND,
} from "@lexical/list";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useExtensionSignalValue } from "@lexical/react/useExtensionSignalValue";
import { useLexicalRovingTabIndexRef } from "@lexical/react/useLexicalRovingTabIndexRef";
import {
  FORMAT_TEXT_COMMAND,
  REDO_COMMAND,
  UNDO_COMMAND,
  type LexicalCommand,
} from "lexical";

import { Separator } from "@/components/ui/separator";

import { ToolbarStateExtension } from "../_utils/postTextExtension";

import { BlockMenu } from "./BlockMenu";
import { InsertMenu } from "./InsertMenu";
import { LinkWindow } from "./LinkWindow";
import { ToolbarButton } from "./ToolbarButton";

const divider = (
  <Separator
    orientation="vertical"
    className="mx-1 h-5 data-vertical:self-center"
  />
);

// Only while the page is on screen: Next hides a page it leaves, and its styles would stay.
function whileShown(style: HTMLStyleElement | null) {
  if (style) style.media = "";
  return () => {
    if (style) style.media = "not all";
  };
}

export function PostTextToolbar() {
  const [editor] = useLexicalComposerContext();
  const rovingRef = useLexicalRovingTabIndexRef();
  const block = useExtensionSignalValue(ToolbarStateExtension, "block");
  const isBold = useExtensionSignalValue(ToolbarStateExtension, "isBold");
  const isItalic = useExtensionSignalValue(ToolbarStateExtension, "isItalic");
  const isCard = useExtensionSignalValue(ToolbarStateExtension, "isCard");
  const canUndo = useExtensionSignalValue(HistoryExtension, "canUndo");
  const canRedo = useExtensionSignalValue(HistoryExtension, "canRedo");

  // Focused first, so the text has a cursor even when nobody has clicked in it yet.
  function run<Payload>(command: LexicalCommand<Payload>, payload: Payload) {
    editor.focus(() => editor.dispatchCommand(command, payload));
  }

  return (
    <div
      ref={rovingRef}
      role="toolbar"
      aria-label="Formato del texto"
      className="sticky top-26 z-10 flex gap-0.5 overflow-x-auto rounded-t-md border-b bg-muted p-1"
    >
      {/* This toolbar and the bars over it cover the top of the page, so it scrolls before the cursor gets under them. */}
      <style ref={whileShown}>{"html { scroll-padding-top: 144px; }"}</style>
      <BlockMenu isSubtitle={block === "subtitle"} disabled={isCard} />
      {divider}
      <ToolbarButton
        label="Negrita"
        icon={TextBoldIcon}
        aria-pressed={isBold}
        disabled={isCard}
        onClick={() => run(FORMAT_TEXT_COMMAND, "bold")}
      />
      <ToolbarButton
        label="Cursiva"
        icon={TextItalicIcon}
        aria-pressed={isItalic}
        disabled={isCard}
        onClick={() => run(FORMAT_TEXT_COMMAND, "italic")}
      />
      <LinkWindow disabled={isCard} />
      <ToolbarButton
        label="Lista"
        icon={LeftToRightListBulletIcon}
        aria-pressed={block === "bullet"}
        disabled={isCard}
        onClick={() =>
          run(
            block === "bullet"
              ? REMOVE_LIST_COMMAND
              : INSERT_UNORDERED_LIST_COMMAND,
            undefined,
          )
        }
      />
      <ToolbarButton
        label="Lista numerada"
        icon={LeftToRightListNumberIcon}
        aria-pressed={block === "number"}
        disabled={isCard}
        onClick={() =>
          run(
            block === "number"
              ? REMOVE_LIST_COMMAND
              : INSERT_ORDERED_LIST_COMMAND,
            undefined,
          )
        }
      />
      {divider}
      <InsertMenu />
      {divider}
      <ToolbarButton
        label="Deshacer"
        icon={Undo02Icon}
        disabled={!canUndo}
        onClick={() => run(UNDO_COMMAND, undefined)}
      />
      <ToolbarButton
        label="Rehacer"
        icon={Redo02Icon}
        disabled={!canRedo}
        onClick={() => run(REDO_COMMAND, undefined)}
      />
    </div>
  );
}
