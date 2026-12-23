"use client";

import { HistoryExtension } from "@lexical/history";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useExtensionDependency } from "@lexical/react/useExtensionComponent";
import { useExtensionSignalValue } from "@lexical/react/useExtensionSignalValue";
import {
  $getNodeByKey,
  $setState,
  HISTORY_MERGE_TAG,
  type NodeKey,
} from "lexical";
import {
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from "react";

import { Field, FieldError } from "@/components/ui/field";
// eslint-disable-next-line no-restricted-imports -- A card's field belongs to the text, not to a form.
import { Input } from "@/components/ui/input";
// eslint-disable-next-line no-restricted-imports -- A card's field belongs to the text, not to a form.
import { Textarea } from "@/components/ui/textarea";

import { CardsExtension, cardStates } from "../_utils/cardsExtension";

const controls = { input: Input, textarea: Textarea };

// A field inside a card. Its text lives in the card, and what is wrong with it shows after leaving it.
export function CardField({
  nodeKey,
  name,
  value,
  label,
  placeholder = label,
  problem,
  control = "input",
  className,
  children,
}: {
  nodeKey: NodeKey;
  name: keyof typeof cardStates;
  value: string;
  label: string;
  placeholder?: string;
  problem: string | undefined;
  control?: keyof typeof controls;
  className?: string;
  children?: ReactNode;
}) {
  const id = useId();
  const Control = controls[control];
  const [editor] = useLexicalComposerContext();
  const { newCard } = useExtensionDependency(CardsExtension).output;
  // Only a card just inserted waits for its field to be left: one that comes back, by Deshacer, a paste or a reload, already was.
  const [wasLeft, setWasLeft] = useState(() => newCard.peek() !== nodeKey);
  // Letters typed closer together than this are one step to undo, as in the text.
  const pause = useExtensionSignalValue(HistoryExtension, "delay");
  const lastTyped = useRef(-Infinity);
  const error = wasLeft ? problem : undefined;

  function change({
    target,
    timeStamp,
  }: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const isSameWord = timeStamp - lastTyped.current < pause;
    lastTyped.current = timeStamp;
    editor.update(
      () => {
        const card = $getNodeByKey(nodeKey);
        if (card) $setState(card, cardStates[name], target.value);
      },
      // At once, or the cursor jumps to the end of the field.
      { discrete: true, tag: isSameWord ? HISTORY_MERGE_TAG : undefined },
    );
  }

  return (
    <Field data-invalid={!!error}>
      <div className="flex items-center gap-2">
        <Control
          name={name}
          value={value}
          onChange={change}
          onBlur={({ target }) => {
            // Going to another window or tab leaves the field with the focus.
            if (target !== document.activeElement) setWasLeft(true);
          }}
          autoComplete="off"
          aria-label={label}
          placeholder={placeholder}
          aria-invalid={!!error}
          aria-describedby={error ? id : undefined}
          className={className}
        />
        {children}
      </div>
      {error ? <FieldError id={id}>{error}</FieldError> : null}
    </Field>
  );
}
