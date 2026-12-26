"use client";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useExtensionDependency } from "@lexical/react/useExtensionComponent";
import {
  $create,
  $getNodeByKey,
  $setState,
  COMMAND_PRIORITY_EDITOR,
  type NodeKey,
} from "lexical";
import { useEffect, useState } from "react";

import { postPhotoShape, type SavedImage } from "@/lib/validation/images";
import { showErrorToast } from "@/utils/showErrorToast";

import { PhotoNode } from "../_utils/cardNodes";
import {
  CardsExtension,
  insertCardCommand,
  openPhotoCommand,
  photoState,
} from "../_utils/cardsExtension";

import { PhotoDialog } from "./PhotoDialog";

// The photo window of every Foto card. Outside of them, because Lexical takes a card apart when Next hides the page.
export function PhotoCardWindow() {
  const [editor] = useLexicalComposerContext();
  const { takeNewField } = useExtensionDependency(CardsExtension).output;
  const [isOpen, setIsOpen] = useState(false);
  const [cardKey, setCardKey] = useState<NodeKey | null>(null);

  useEffect(
    () =>
      editor.registerCommand(
        openPhotoCommand,
        (key) => {
          setCardKey(key);
          setIsOpen(true);
          return true;
        },
        COMMAND_PRIORITY_EDITOR,
      ),
    [editor],
  );

  function put(photo: SavedImage) {
    if (cardKey === null) {
      editor.dispatchCommand(insertCardCommand, () =>
        $setState($create(PhotoNode), photoState, photo),
      );
      return;
    }
    editor.update(
      () => {
        const card = $getNodeByKey(cardKey);
        if (card instanceof PhotoNode) {
          $setState(card, photoState, photo);
          return;
        }
        // A save that refused a photo can bring another text while the window is open.
        showErrorToast(
          "El texto cambió y la foto no se agregó. Agréguela de nuevo.",
        );
      },
      // On screen before the window closes and gives the focus back.
      { discrete: true },
    );
  }

  return (
    <PhotoDialog
      isOpen={isOpen}
      setIsOpen={setIsOpen}
      title="Foto"
      shape={postPhotoShape}
      onSaved={put}
      finalFocus={() =>
        takeNewField() ||
        (cardKey &&
          editor
            .getElementByKey(cardKey)
            ?.querySelector<HTMLElement>('[name="image"]')) ||
        editor.getRootElement()
      }
    />
  );
}
