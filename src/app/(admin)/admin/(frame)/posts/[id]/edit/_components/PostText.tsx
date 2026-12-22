"use client";

import {
  buildEditorFromExtensions,
  configExtension,
  defineExtension,
} from "@lexical/extension";
import { LexicalExtensionEditorComposer } from "@lexical/react/LexicalExtensionEditorComposer";
import { ReactExtension } from "@lexical/react/ReactExtension";
import { ReactProviderExtension } from "@lexical/react/ReactProviderExtension";
import { useId, useState } from "react";
import { useFormContext } from "react-hook-form";

import { Field, FieldError, FieldTitle } from "@/components/ui/field";
import { useFieldError } from "@/hooks/useFieldError";
import { cn } from "@/lib/utils";
import type { PostValues } from "@/lib/validation/posts";

import { PostTextExtension } from "../_utils/postTextExtension";

import { PostTextArea } from "./PostTextArea";
import { PostTextToolbar } from "./PostTextToolbar";

export function PostText() {
  const id = useId();
  const { getValues } = useFormContext<PostValues>();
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
          <PostTextArea
            labelId={`${id}-label`}
            errorId={error ? `${id}-error` : undefined}
          />
        </div>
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
