"use client";

import type { NodeKey } from "lexical";

import { findCardErrors } from "@/lib/validation/postBody";

import { CardField } from "./CardField";
import { CardFrame } from "./CardFrame";

export function QuestionCard({
  nodeKey,
  text,
}: {
  nodeKey: NodeKey;
  text: string;
}) {
  const errors = findCardErrors({ type: "question", text });

  return (
    <CardFrame nodeKey={nodeKey} type="question">
      <CardField
        nodeKey={nodeKey}
        name="text"
        value={text}
        label="Pregunta"
        placeholder="La pregunta"
        problem={errors.text?.[0]}
      />
    </CardFrame>
  );
}
