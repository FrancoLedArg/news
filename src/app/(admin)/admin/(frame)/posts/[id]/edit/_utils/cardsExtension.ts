import { AriaLiveRegionExtension } from "@lexical/a11y";
import { ClickAfterLastBlockExtension, signal } from "@lexical/extension";
import { $handleListInsertParagraph } from "@lexical/list";
import {
  $caretFromPoint,
  $createNodeSelection,
  $createParagraphNode,
  $flushSyncAfterUpdate,
  $getNearestNodeFromDOMNode,
  $getRoot,
  $getSelection,
  $getSiblingCaret,
  $insertNodeToNearestRootAtCaret,
  $isElementNode,
  $isEventFromEmbeddedInput,
  $isExtendableTextPointCaret,
  $isNodeSelection,
  $isParagraphNode,
  $isRangeSelection,
  $isRootNode,
  $isTextPointCaret,
  $setSelection,
  CLICK_COMMAND,
  COMMAND_PRIORITY_CRITICAL,
  COMMAND_PRIORITY_EDITOR,
  COMMAND_PRIORITY_LOW,
  CONTROL_OR_META,
  createCommand,
  createState,
  DecoratorNode,
  defineExtension,
  DELETE_CHARACTER_COMMAND,
  DELETE_LINE_COMMAND,
  DELETE_WORD_COMMAND,
  DRAGSTART_COMMAND,
  isDOMNode,
  isExactShortcutMatch,
  isHTMLElement,
  KEY_DOWN_COMMAND,
  KEY_ENTER_COMMAND,
  KEY_ESCAPE_COMMAND,
  mergeRegister,
  PASTE_COMMAND,
  registerEventListener,
  RootNode,
  stringValue,
  type LexicalEditor,
  type LexicalNode,
  type NodeCaret,
  type NodeKey,
  type PointCaret,
} from "lexical";
import type { ReactNode } from "react";

import { imageSchema } from "@/lib/validation/images";
import type { CardType } from "@/lib/validation/postBody";

import { cardKinds } from "./cardKinds";

export const cardStates = {
  text: createState("text", { parse: stringValue() }),
  author: createState("author", { parse: stringValue() }),
  url: createState("url", { parse: stringValue() }),
  caption: createState("caption", { parse: stringValue() }),
};

export const photoState = createState("image", {
  parse: (value) => imageSchema.nullable().catch(null).parse(value),
});

// Splits the block the caret is in, without leaving an empty half.
function $putBetweenBlocks(card: CardNode, caret: PointCaret<"next">) {
  $insertNodeToNearestRootAtCaret(card, caret, { $shouldSplit: () => false });
}

// What every card is: a block of its own among the paragraphs, whose words go along when it is copied.
export class CardNode extends DecoratorNode<ReactNode> {
  $config() {
    return this.config(Symbol.for("CardNode"), {
      extends: DecoratorNode,
      // A paste can leave it inside a paragraph, a subtitle or a list.
      $transform: (card: CardNode) => {
        const parent = card.getParent();
        if (!parent || $isRootNode(parent)) return;
        $putBetweenBlocks(card, $getSiblingCaret(card, "next"));
        if (parent.isEmpty()) parent.remove();
      },
    });
  }

  // What it says, a line for each field.
  getWords(): string[] {
    return [];
  }

  isInline(): false {
    return false;
  }

  createDOM() {
    const element = document.createElement("div");
    element.className = "my-4";
    return element;
  }

  updateDOM(): false {
    return false;
  }

  getTextContent() {
    const words = this.getWords().filter(Boolean);
    return words.length > 0 ? `${words.join("\n")}\n\n` : "";
  }

  exportDOM() {
    const element = document.createElement("div");
    for (const line of this.getTextContent().trim().split("\n")) {
      element.appendChild(document.createElement("p")).textContent = line;
    }
    return { element };
  }
}

function $isCardNode(node: LexicalNode | null | undefined): node is CardNode {
  return node instanceof CardNode;
}

export function $selectCard(card: LexicalNode) {
  const selection = $createNodeSelection();
  selection.add(card.getKey());
  $setSelection(selection);
}

function $getSelectedCard() {
  const selection = $getSelection();
  if (!$isNodeSelection(selection)) return null;
  const [card, another] = selection.getNodes();
  return $isCardNode(card) && !another ? card : null;
}

// The card an event comes from.
function $findCard({ target }: Event) {
  const node = isDOMNode(target) ? $getNearestNodeFromDOMNode(target) : null;
  return $isCardNode(node) ? node : null;
}

function findFirstField(editor: LexicalEditor, card: NodeKey) {
  return editor
    .getElementByKey(card)
    ?.querySelector<HTMLElement>("input, textarea");
}

// The card right beside a cursor that has no more words of its block on that side.
function $findCardBeside(isBackward: boolean) {
  const selection = $getSelection();
  if (!$isRangeSelection(selection) || !selection.isCollapsed()) return null;
  const block = selection.anchor.getNode();
  // An empty line goes away, and Lexical selects the card by itself.
  if ($isElementNode(block) && block.isEmpty()) return null;

  const point = $caretFromPoint(
    selection.anchor,
    isBackward ? "previous" : "next",
  );
  if ($isTextPointCaret(point) && $isExtendableTextPointCaret(point)) {
    return null;
  }
  let caret: NodeCaret | null = $isTextPointCaret(point)
    ? point.getSiblingCaret()
    : point;
  while (caret && !caret.getNodeAtCaret()) caret = caret.getParentCaret();
  const node = caret?.getNodeAtCaret();
  return $isCardNode(node) ? node : null;
}

export const insertCardCommand = createCommand<() => CardNode>("INSERT_CARD");

// For the card with this key, or for a new one, which goes in the text with its photo.
export const openPhotoCommand = createCommand<NodeKey | null>("OPEN_PHOTO");

export const CardsExtension = defineExtension({
  name: "botica/cards",
  dependencies: [ClickAfterLastBlockExtension, AriaLiveRegionExtension],
  build(editor) {
    // The card just inserted, until its first field is asked for.
    const newCard = signal<NodeKey | null>(null);
    return {
      newCard,
      takeNewField() {
        const card = newCard.peek();
        newCard.value = null;
        const field = card ? findFirstField(editor, card) : null;
        // Base UI focuses it without scrolling, and it can be below the screen.
        field?.scrollIntoView({ block: "nearest" });
        return field;
      },
    };
  },
  register: (editor, _config, state) => {
    const { newCard } = state.getOutput();
    const { announce } = state.getDependency(AriaLiveRegionExtension).output;
    let announced: NodeKey | null = null;

    // The first key only selects the card, so one slip never takes its words away.
    function $selectInsteadOfDeleting(isBackward: boolean) {
      const card = $findCardBeside(isBackward);
      if (card) $selectCard(card);
      return card !== null;
    }

    return mergeRegister(
      // At the cursor, with a line under it to go on writing.
      editor.registerCommand(
        insertCardCommand,
        ($createCard) => {
          const card = $createCard();
          // As Enter does: an empty item of a list becomes a line of its own.
          $handleListInsertParagraph();
          const selection = $getSelection() ?? $getRoot().selectEnd();
          const last = selection.getNodes().at(-1);
          $putBetweenBlocks(
            card,
            $isRangeSelection(selection)
              ? $caretFromPoint(selection.focus, "next")
              : $getSiblingCaret(
                  last ?? $getRoot().getLastChildOrThrow(),
                  "next",
                ),
          );
          if (!card.getNextSibling()) card.insertAfter($createParagraphNode());
          newCard.value = card.getKey();
          // On screen before the menu closes and gives it the focus.
          $flushSyncAfterUpdate();
          return true;
        },
        COMMAND_PRIORITY_EDITOR,
      ),
      // Without its last card a text would have no line left to write on.
      editor.registerNodeTransform(RootNode, (root) => {
        if (root.isEmpty()) root.append($createParagraphNode());
      }),
      // A key pressed inside a card is the card's: the text would answer it too.
      editor.registerCommand(
        KEY_DOWN_COMMAND,
        (event) => {
          const isForTheText =
            event.key === "Escape" ||
            isExactShortcutMatch(event, "z", CONTROL_OR_META) ||
            isExactShortcutMatch(event, "z", {
              ...CONTROL_OR_META,
              shiftKey: true,
            }) ||
            isExactShortcutMatch(event, "y", CONTROL_OR_META);
          return !isForTheText && $findCard(event) !== null;
        },
        COMMAND_PRIORITY_CRITICAL,
      ),
      editor.registerCommand(
        KEY_ESCAPE_COMMAND,
        (event) => {
          const card = $findCard(event);
          if (!card) return false;
          editor.getRootElement()?.focus({ preventScroll: true });
          $selectCard(card);
          return true;
        },
        COMMAND_PRIORITY_LOW,
      ),
      editor.registerCommand(
        KEY_ENTER_COMMAND,
        (event) => {
          const card = $getSelectedCard();
          if (!card) return false;
          event?.preventDefault();
          findFirstField(editor, card.getKey())?.focus();
          return true;
        },
        COMMAND_PRIORITY_LOW,
      ),
      // Selected as a whole, a card is moved by cutting and pasting it.
      editor.registerCommand(
        CLICK_COMMAND,
        (event) => {
          const card = $findCard(event);
          const isOnControl =
            isHTMLElement(event.target) &&
            event.target.closest("input, textarea, button, a");
          if (!card || isOnControl) return false;
          $selectCard(card);
          return true;
        },
        COMMAND_PRIORITY_LOW,
      ),
      ...[
        DELETE_CHARACTER_COMMAND,
        DELETE_WORD_COMMAND,
        DELETE_LINE_COMMAND,
      ].map((command) =>
        editor.registerCommand(
          command,
          $selectInsteadOfDeleting,
          COMMAND_PRIORITY_LOW,
        ),
      ),
      // What is pasted on a selected card goes on a line of its own under it, not in its place.
      editor.registerCommand(
        PASTE_COMMAND,
        (event) => {
          const card = $getSelectedCard();
          if (!card || $isEventFromEmbeddedInput(event)) return false;
          const next = card.getNextSibling();
          if ($isParagraphNode(next) && next.isEmpty()) {
            next.select();
          } else {
            const line = $createParagraphNode();
            card.insertAfter(line);
            line.select();
          }
          return false;
        },
        COMMAND_PRIORITY_LOW,
      ),
      // With a card selected there is no cursor, and a browser then pastes on the page's body.
      editor.registerRootListener((root) => {
        if (!root) return;
        const { ownerDocument } = root;
        return registerEventListener(ownerDocument, "paste", (event) => {
          if (
            event.target === ownerDocument.body &&
            ownerDocument.activeElement === root
          ) {
            editor.dispatchCommand(PASTE_COMMAND, event);
          }
        });
      }),
      // The words dragged out of a field would leave the card and land nowhere.
      editor.registerCommand(
        DRAGSTART_COMMAND,
        (event) => {
          if (!$findCard(event)) return false;
          event.preventDefault();
          return true;
        },
        COMMAND_PRIORITY_LOW,
      ),
      editor.registerUpdateListener(({ editorState }) => {
        const root = editor.getRootElement();
        // Not while someone is in one of its fields.
        const card =
          root && root.ownerDocument.activeElement === root
            ? editorState.read($getSelectedCard)
            : null;
        const key = card?.getKey() ?? null;
        if (key === announced) return;
        announced = key;
        if (!card) return;
        const { label } = cardKinds[card.getType() as CardType];
        announce(
          `Tarjeta seleccionada: ${label}. Enter para editarla, Suprimir para quitarla.`,
        );
      }),
    );
  },
});
