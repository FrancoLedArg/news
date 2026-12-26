"use client";

import { useLayoutEffect } from "react";
import { useFormContext, useFormState, useWatch } from "react-hook-form";

import { discardChanges } from "@/actions/posts/discardChanges";
import { publishPost } from "@/actions/posts/publishPost";
import type { State } from "@/components/PostState";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { missingToPublish, type PostValues } from "@/lib/validation/posts";

import { PostMenu } from "../../../_components/PostMenu";
import type { usePostActions } from "../../../_hooks/usePostActions";
import { autosaveToastId } from "../_hooks/useAutosave";

const discardToastId = "discard";

export function PostActions({
  state,
  siteUrl,
  canPublish,
  hasNewText,
  afterSaving,
  actions,
}: {
  state: State;
  siteUrl: string | null;
  canPublish: boolean;
  hasNewText: boolean;
  afterSaving: (change: (isSaved: boolean) => Promise<void>) => Promise<void>;
  actions: ReturnType<typeof usePostActions>;
}) {
  const { waitingFor, isOnScreen, wait, send, unpublish, sendToTrash } =
    actions;
  const { control, getValues, reset, subscribe, trigger } =
    useFormContext<PostValues>();
  const isIncomplete = useWatch({
    control,
    compute: (values: PostValues) => missingToPublish(values).length > 0,
  });
  const { errors } = useFormState({ control });
  // A part that can't be saved can't be published either. "root" is a save that failed.
  const hasFieldError = Object.keys(errors).some((name) => name !== "root");
  const isDraft = state === "draft";
  const canDiscard = canPublish && !isDraft;
  const isWaiting = waitingFor !== null;
  const hasChanges = state === "changes" || hasNewText;

  // Its Deshacer writes in this page's fields, which save nothing once Next hides them.
  useLayoutEffect(() => () => toast.close(discardToastId), []);

  function publish() {
    return wait("publish", () =>
      afterSaving(async (isSaved) => {
        if (!isSaved) return;
        await send(publishPost, () =>
          showDone(isDraft ? "Nota publicada" : "Cambios publicados"),
        );
      }),
    );
  }

  function discard() {
    return wait("discard", () =>
      afterSaving(() =>
        send(discardChanges, (published) => {
          const discarded = getValues();
          reset(published);
          if (!isOnScreen()) {
            showDone("Cambios descartados");
            return;
          }
          // Deshacer would erase what is written from here on, so it goes at the first change.
          const unsubscribe = subscribe({
            formState: { values: true, isDirty: true },
            callback: ({ isDirty }) => {
              if (isDirty) toast.close(discardToastId);
            },
          });
          toast.add({
            id: discardToastId,
            title: "Cambios descartados",
            timeout: 10_000,
            onClose: unsubscribe,
            actionProps: {
              children: "Deshacer",
              onClick: () => {
                toast.close(discardToastId);
                // Unsaved again, so the autosave takes it from here.
                reset(discarded, { keepDefaultValues: true });
                showDone("Cambios recuperados");
              },
            },
          });
        }),
      ),
    );
  }

  function trash() {
    return wait("trash", () =>
      afterSaving(async (isSaved) => {
        // Only a text that can never be saved, such as a title over its limit, doesn't keep the post here.
        if (!isSaved && (await trigger())) return;
        toast.close(autosaveToastId);
        await sendToTrash();
      }),
    );
  }

  return (
    <div className="flex items-center gap-2">
      <PostMenu
        siteUrl={siteUrl}
        onUnpublish={
          canDiscard ? () => wait("unpublish", () => unpublish()) : undefined
        }
        onTrash={canPublish || isDraft ? trash : undefined}
        waitingFor={waitingFor}
      >
        {canDiscard ? (
          <DropdownMenuItem
            className="sm:hidden"
            disabled={!hasChanges}
            onClick={discard}
          >
            Descartar
          </DropdownMenuItem>
        ) : null}
      </PostMenu>
      {canDiscard ? (
        <Button
          variant="outline"
          className="max-sm:hidden"
          focusableWhenDisabled
          disabled={isWaiting || !hasChanges}
          onClick={discard}
        >
          {waitingFor === "discard" ? (
            <Spinner data-icon="inline-start" />
          ) : null}
          Descartar
        </Button>
      ) : null}
      {canPublish ? (
        <Button
          focusableWhenDisabled
          disabled={
            isWaiting ||
            isIncomplete ||
            hasFieldError ||
            (!isDraft && !hasChanges)
          }
          onClick={publish}
        >
          {waitingFor === "publish" ? (
            <Spinner data-icon="inline-start" />
          ) : null}
          {isDraft ? "Publicar" : "Publicar cambios"}
        </Button>
      ) : null}
    </div>
  );
}

function showDone(title: string) {
  toast.add({ type: "success", title });
}
