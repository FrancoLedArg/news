"use client";

import {
  buildEditorFromExtensions,
  configExtension,
  defineExtension,
} from "@lexical/extension";
import { LexicalExtensionEditorComposer } from "@lexical/react/LexicalExtensionEditorComposer";
import { ReactExtension } from "@lexical/react/ReactExtension";
import { ReactProviderExtension } from "@lexical/react/ReactProviderExtension";
import { $getRoot } from "lexical";
import { useId, useState } from "react";
import { useFormContext } from "react-hook-form";

import { Field, FieldError, FieldTitle } from "@/components/ui/field";
import { useFieldError } from "@/hooks/useFieldError";
import { cn } from "@/lib/utils";
import type { PostValues } from "@/lib/validation/posts";

import { PostTextExtension } from "../_utils/postTextExtension";

import { PhotoCardWindow } from "./PhotoCardWindow";
import { PostTextArea } from "./PostTextArea";
import { PostTextToolbar } from "./PostTextToolbar";

export function PostText() {
  const id = useId();
  const {
    getValues,
    formState: { isReady },
  } = useFormContext<PostValues>();
  const error = useFieldError<PostValues>("body");
  // Not LexicalExtensionComposer: it disposes its editor when Next hides the page, and Back would bring it back dead.
  const [editor] = useState(() =>
    buildEditorFromExtensions(
      defineExtension({
        name: "botica/post-text-field",
        $initialEditorState: JSON.stringify(getValues("body")),
        dependencies: [
          ReactProviderExtension,
          configExtension(ReactExtension, { contentEditable: null }),
          PostTextExtension,
        ],
      }),
    ),
  );

  return (
    <Field data-invalid={!!error}>
      <FieldTitle id={`${id}-label`}>Texto</FieldTitle>
      <LexicalExtensionEditorComposer initialEditor={editor}>
        <div
          className={cn(
            "rounded-md border border-input bg-card text-foreground shadow-control transition-[border-color,box-shadow] duration-120 ease-app hover:border-foreground/32 has-[[contenteditable]:focus]:border-ring has-[[contenteditable]:focus]:ring-3 has-[[contenteditable]:focus]:ring-foreground/8",
            error && "border-destructive-edge",
          )}
        >
          <PostTextToolbar />
          {isReady ? (
            <PostTextArea
              labelId={`${id}-label`}
              errorId={error ? `${id}-error` : undefined}
            />
          ) : (
            // Lexical's own server HTML is an empty box that takes letters.
            <div className="min-h-72 px-3 pt-3 pb-5 type-label leading-6 whitespace-pre-line text-foreground/40 max-md:text-base max-md:leading-6">
              {editor.getEditorState().read(() =>
                $getRoot()
                  .getChildren()
                  .map((block) => (
                    <p key={block.getKey()} className="mb-3 min-h-6">
                      {/* Lexical leaves an empty line between a list's items. */}
                      {block.getTextContent().replaceAll("\n\n", "\n")}
                    </p>
                  )),
              )}
            </div>
          )}
        </div>
        <PhotoCardWindow />
      </LexicalExtensionEditorComposer>
      {error ? (
        <FieldError id={`${id}-error`}>
          {/* An error deep in the text has no message of its own here. */}
          {error.message ??
            "El texto tiene algo que no se puede guardar. Deshaga lo último que pegó o escribió."}
        </FieldError>
      ) : null}
    </Field>
  );
}
