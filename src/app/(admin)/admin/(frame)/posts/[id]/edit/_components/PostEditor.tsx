"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { useFormContext } from "react-hook-form";

import { PostState, type State } from "@/components/PostState";
import type { PostValues } from "@/lib/validation/posts";

import { usePostActions } from "../../../_hooks/usePostActions";
import { useAutosave } from "../_hooks/useAutosave";
import { useUnsavedWarning } from "../_hooks/useUnsavedWarning";

import { PostActions } from "./PostActions";

// The fields are its children, so its own state never renders them again.
export function PostEditor({
  id,
  staffId,
  state,
  siteUrl,
  values,
  canPublish,
  children,
}: {
  id: number;
  staffId: number;
  state: State;
  siteUrl: string | null;
  values: PostValues;
  canPublish: boolean;
  children: ReactNode;
}) {
  const { bfcacheId } = useRouter();
  const { reset } = useFormContext<PostValues>();
  const actions = usePostActions({ id, path: `/posts/${id}/edit` });
  const { save, afterSaving, isUnsaved, isRefreshing } = useAutosave(
    id,
    staffId,
  );
  useUnsavedWarning(isUnsaved);

  const openedAs = useRef(bfcacheId);

  // Next keeps the form of a page that was left. Opened again by a link, it shows what is saved, unless something never was.
  useEffect(() => {
    if (openedAs.current === bfcacheId) return;
    openedAs.current = bfcacheId;
    if (isUnsaved) return;
    reset(values);
  }, [bfcacheId, isUnsaved, reset, values]);

  return (
    // Leaving a field saves at once, so what is done next never overtakes the text.
    <div className="flex flex-1 flex-col" onBlur={() => save.flush()}>
      <div className="sticky top-12 z-20 flex h-14 items-center justify-between gap-3 bg-background px-4 sm:px-8">
        <span className="type-body-sm text-muted-foreground">
          <PostState state={state} />
        </span>
        <PostActions
          state={state}
          siteUrl={siteUrl}
          canPublish={canPublish}
          hasNewText={isUnsaved || isRefreshing}
          afterSaving={afterSaving}
          actions={actions}
        />
      </div>
      {/* Descartar would throw away what is written now, and Eliminar takes the post with it. */}
      <div
        className="contents"
        inert={
          actions.waitingFor === "discard" || actions.waitingFor === "trash"
        }
      >
        {children}
      </div>
    </div>
  );
}
