"use client";

import type { NodeKey } from "lexical";

import { findCardErrors } from "@/lib/validation/postBody";

import { CardField } from "./CardField";
import { CardFrame } from "./CardFrame";

export function QuoteCard({
  nodeKey,
  text,
  author,
}: {
  nodeKey: NodeKey;
  text: string;
  author: string;
}) {
  const errors = findCardErrors({ type: "quote-card", text, author });

  return (
    <CardFrame nodeKey={nodeKey} type="quote-card">
      <div className="flex flex-col gap-2">
        <CardField
          nodeKey={nodeKey}
          name="text"
          value={text}
          label="Frase"
          problem={errors.text?.[0]}
          control="textarea"
          className="max-h-none min-h-16"
        />
        <CardField
          nodeKey={nodeKey}
          name="author"
          value={author}
          label="Quién lo dijo"
          problem={errors.author?.[0]}
        />
      </div>
    </CardFrame>
  );
}
