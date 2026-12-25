"use client";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import {
  $getRoot,
  $setState,
  CLEAR_HISTORY_COMMAND,
  HISTORY_MERGE_TAG,
  SKIP_DOM_SELECTION_TAG,
  type LexicalEditor,
} from "lexical";
import { useEffect, useImperativeHandle } from "react";
import { useController, useFormContext } from "react-hook-form";

import { findCardErrors, postBodySchema } from "@/lib/validation/postBody";
import type { PostValues } from "@/lib/validation/posts";

import { PhotoNode } from "../_utils/cardNodes";
import { photoState } from "../_utils/cardsExtension";

const placeholder = "Escriba el texto de la nota";
const fromTheForm = "from-the-form";

// As it is stored: Lexical writes more than that, and the database gives it back in another order.
function written(body: unknown) {
  return JSON.stringify(postBodySchema.safeParse(body).data ?? body);
}

function readBody(editor: LexicalEditor) {
  const editorState = editor.getEditorState();
  return editorState.read(() => editorState.toJSON(true), { editor });
}

export function PostTextArea({
  labelId,
  errorId,
}: {
  labelId: string;
  errorId: string | undefined;
}) {
  const [editor] = useLexicalComposerContext();
  const { getValues } = useFormContext<PostValues>();
  const {
    field: { value, onChange, onBlur, ref },
  } = useController<PostValues, "body">({ name: "body" });

  useEffect(
    () =>
      editor.registerUpdateListener(({ dirtyElements, dirtyLeaves, tags }) => {
        const onlyMovedTheCursor =
          dirtyElements.size === 0 && dirtyLeaves.size === 0;
        if (onlyMovedTheCursor || tags.has(fromTheForm)) return;
        const body = readBody(editor);
        if (written(body) !== written(getValues("body"))) onChange(body);
      }),
    [editor, getValues, onChange],
  );

  // The editor keeps its own text: it takes the form's only when the form got another one, as Descartar and opening the post again do.
  useEffect(() => {
    // Not the value drawn, which a letter typed since then has left behind.
    const body = getValues("body");
    if (written(body) === written(readBody(editor))) return;

    // A save can take a photo out of its card. Changed in place, the cursor stays where it was.
    editor.update(
      () => {
        for (const [index, card] of $getRoot().getChildren().entries()) {
          const block = body.root.children[index];
          if (
            card instanceof PhotoNode &&
            block?.type === "photo" &&
            !block.image
          ) {
            $setState(card, photoState, null);
          }
        }
      },
      {
        discrete: true,
        tag: [fromTheForm, HISTORY_MERGE_TAG, SKIP_DOM_SELECTION_TAG],
      },
    );
    if (written(body) === written(readBody(editor))) return;

    editor.setEditorState(editor.parseEditorState(JSON.stringify(body)), {
      tag: fromTheForm,
    });
    editor.dispatchCommand(CLEAR_HISTORY_COMMAND, undefined);
  }, [editor, getValues, value]);

  // What setFocus("body") calls: a card that is not complete goes first.
  useImperativeHandle(
    ref,
    () => ({
      focus() {
        const field = editor.read(() => {
          for (const block of $getRoot().getChildren()) {
            const [name] = Object.keys(findCardErrors(block.exportJSON()));
            if (!name) continue;
            return editor
              .getElementByKey(block.getKey())
              ?.querySelector<HTMLElement>(`[name="${name}"]`);
          }
        });
        (field ?? editor.getRootElement())?.focus();
      },
    }),
    [editor],
  );

  return (
    <div className="relative type-label leading-6 max-md:text-base max-md:leading-6">
      <ContentEditable
        onBlur={onBlur}
        aria-labelledby={labelId}
        aria-describedby={errorId}
        ariaInvalid={!!errorId}
        aria-placeholder={placeholder}
        placeholder={
          <div className="pointer-events-none absolute top-3 left-3 text-muted-foreground">
            {placeholder}
          </div>
        }
        className="min-h-72 px-3 pt-3 pb-5 outline-none"
      />
    </div>
  );
}
