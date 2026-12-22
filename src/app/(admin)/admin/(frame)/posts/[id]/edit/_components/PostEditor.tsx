"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { useFormContext } from "react-hook-form";

import type { PostValues } from "@/lib/validation/posts";

import { PostState, type State } from "../../../_components/PostState";
import { useAutosave } from "../_hooks/useAutosave";
import { useUnsavedWarning } from "../_hooks/useUnsavedWarning";

import { PostActions } from "./PostActions";

// The bar and, under it, the fields: they are its children, so its own state never renders them again.
export function PostEditor({
  id,
  staffId,
  state,
  values,
  canPublish,
  children,
}: {
  id: number;
  staffId: number;
  state: State;
  values: PostValues;
  canPublish: boolean;
  children: ReactNode;
}) {
  const { bfcacheId } = useRouter();
  const { reset } = useFormContext<PostValues>();
  // Not the prop: a refresh gives the page to whoever is logged in now, and the text is still of who wrote it.
  const writerId = useRef(staffId);
  const { save, afterSaving, onTrashed, isUnsaved, isRefreshing } = useAutosave(
    id,
    writerId,
  );
  useUnsavedWarning(isUnsaved);

  const openedAs = useRef(bfcacheId);

  // Next keeps the form of a page that was left. Opened again by a link, it shows what is saved, unless something never was.
  useEffect(() => {
    if (openedAs.current === bfcacheId) return;
    openedAs.current = bfcacheId;
    if (isUnsaved) return;
    writerId.current = staffId;
    reset(values);
  }, [bfcacheId, isUnsaved, reset, staffId, values]);

  return (
    // Leaving a field saves at once, so what is done next never overtakes the text.
    <div className="flex flex-1 flex-col" onBlur={() => save.flush()}>
      <div className="sticky top-12 z-20 flex h-14 items-center justify-between gap-3 bg-background px-4 sm:px-8">
        <span className="type-body-sm text-muted-foreground">
          <PostState state={state} />
        </span>
        {/* An Invitado may only trash a draft, so a published post has nothing for them here. */}
        {canPublish || state === "draft" ? (
          <PostActions
            id={id}
            state={state}
            canPublish={canPublish}
            hasNewText={isUnsaved || isRefreshing}
            afterSaving={afterSaving}
            onTrashed={onTrashed}
          />
        ) : null}
      </div>
      {children}
    </div>
  );
}
