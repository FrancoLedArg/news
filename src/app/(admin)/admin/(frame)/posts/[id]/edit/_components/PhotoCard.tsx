"use client";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import type { NodeKey } from "lexical";
import { useId } from "react";

import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import type { SavedImage } from "@/lib/validation/images";
import { findCardErrors } from "@/lib/validation/postBody";

import { openPhotoCommand } from "../_utils/cardsExtension";

import { AddPhotoButton } from "./AddPhotoButton";
import { CardField } from "./CardField";
import { CardFrame } from "./CardFrame";
import { PhotoFrame } from "./PhotoFrame";

export function PhotoCard({
  nodeKey,
  photo,
  caption,
}: {
  nodeKey: NodeKey;
  photo: SavedImage | null;
  caption: string;
}) {
  const errorId = useId();
  const [editor] = useLexicalComposerContext();
  const errors = findCardErrors({ type: "photo", image: photo, caption });

  function openWindow() {
    editor.dispatchCommand(openPhotoCommand, nodeKey);
  }

  return (
    <CardFrame nodeKey={nodeKey} type="photo">
      {photo ? (
        <PhotoFrame photo={photo}>
          <Button name="image" variant="outline" size="sm" onClick={openWindow}>
            Cambiar
          </Button>
        </PhotoFrame>
      ) : (
        <div className="flex flex-col gap-2">
          <AddPhotoButton
            name="image"
            data-missing
            aria-describedby={errorId}
            onClick={openWindow}
          >
            Agregar foto
          </AddPhotoButton>
          <FieldError id={errorId}>{errors.image?.[0]}</FieldError>
        </div>
      )}
      <CardField
        nodeKey={nodeKey}
        name="caption"
        value={caption}
        label="Epígrafe"
        placeholder="Epígrafe (opcional)"
        problem={errors.caption?.[0]}
      />
    </CardFrame>
  );
}
