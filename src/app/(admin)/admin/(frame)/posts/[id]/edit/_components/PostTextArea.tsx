"use client";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { CLEAR_HISTORY_COMMAND, type LexicalEditor } from "lexical";
import { useEffect } from "react";
import { useController, useFormContext } from "react-hook-form";

import { postBodySchema } from "@/lib/validation/postBody";
import type { PostValues } from "@/lib/validation/posts";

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
    editor.setEditorState(editor.parseEditorState(JSON.stringify(body)), {
      tag: fromTheForm,
    });
    editor.dispatchCommand(CLEAR_HISTORY_COMMAND, undefined);
  }, [editor, getValues, value]);

  return (
    <div className="relative type-label leading-6 max-md:text-base max-md:leading-6">
      <ContentEditable
        ref={ref}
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
