"use client";

import {
  Facebook01Icon,
  InstagramIcon,
  LinkSquare02Icon,
  NewTwitterIcon,
  YoutubeIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { NodeKey } from "lexical";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { findCardErrors, findEmbed } from "@/lib/validation/postBody";

import { CardField } from "./CardField";
import { CardFrame } from "./CardFrame";

const networkIcons = {
  YouTube: YoutubeIcon,
  Instagram: InstagramIcon,
  X: NewTwitterIcon,
  Facebook: Facebook01Icon,
};

export function EmbedCard({ nodeKey, url }: { nodeKey: NodeKey; url: string }) {
  const errors = findCardErrors({ type: "embed", url });
  const embed = findEmbed(url);

  return (
    <CardFrame nodeKey={nodeKey} type="embed">
      <CardField
        nodeKey={nodeKey}
        name="url"
        value={url}
        label="Enlace"
        placeholder="Pegue el enlace del video o la publicación"
        problem={errors.url?.[0]}
      >
        {embed ? (
          <>
            <span className="flex h-8 shrink-0 items-center gap-1.5 rounded-md border bg-card px-2 type-label-sm">
              <HugeiconsIcon
                icon={networkIcons[embed.network]}
                strokeWidth={2}
                aria-hidden
                className="size-4"
              />
              {embed.network}
            </span>
            <a
              href={embed.url}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              <HugeiconsIcon
                icon={LinkSquare02Icon}
                strokeWidth={2}
                aria-hidden
                data-icon="inline-start"
              />
              Ver
            </a>
          </>
        ) : null}
      </CardField>
    </CardFrame>
  );
}
