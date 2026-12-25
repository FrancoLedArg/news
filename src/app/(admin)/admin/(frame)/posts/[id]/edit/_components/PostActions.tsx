"use client";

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
import { usePostActions } from "../../../_hooks/usePostActions";

export function PostActions({
  id,
  state,
  siteUrl,
  canPublish,
  hasNewText,
  afterSaving,
  onTrashed,
}: {
  id: number;
  state: State;
  siteUrl: string | null;
  canPublish: boolean;
  hasNewText: boolean;
  afterSaving: (change: (isSaved: boolean) => Promise<void>) => Promise<void>;
  onTrashed: () => void;
}) {
  const { waitingFor, wait, send, unpublish, sendToTrash } = usePostActions({
    id,
    path: `/posts/${id}/edit`,
  });
  const { control, reset, trigger } = useFormContext<PostValues>();
  const isIncomplete = useWatch({
    control,
    compute: (values: PostValues) => missingToPublish(values).length > 0,
  });
  const { errors } = useFormState({ control });
  // A part that can't be saved can't be published either. "root" is a save that failed.
  const hasFieldError = Object.keys(errors).some((name) => name !== "root");
  const isDraft = state === "draft";
  const isWaiting = waitingFor !== null;
  const hasChanges = state === "changes" || hasNewText;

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
      afterSaving(async () => {
        const published = await send(discardChanges, () =>
          showDone("Cambios descartados"),
        );
        if (published) reset(published);
      }),
    );
  }

  function trash() {
    return wait("trash", () =>
      afterSaving(async (isSaved) => {
        // Only a text that can never be saved, such as a title over its limit, doesn't keep the post here.
        if (!isSaved && (await trigger())) return;
        await sendToTrash(onTrashed);
      }),
    );
  }

  return (
    <div className="flex items-center gap-2">
      <PostMenu
        siteUrl={siteUrl}
        onUnpublish={canPublish && !isDraft ? unpublish : undefined}
        onTrash={canPublish || isDraft ? trash : undefined}
        waitingFor={waitingFor}
      >
        {canPublish && !isDraft ? (
          <DropdownMenuItem
            className="sm:hidden"
            disabled={!hasChanges}
            onClick={discard}
          >
            Descartar
          </DropdownMenuItem>
        ) : null}
      </PostMenu>
      {canPublish && !isDraft ? (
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
