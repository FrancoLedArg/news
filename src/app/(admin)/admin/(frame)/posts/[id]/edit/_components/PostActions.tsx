"use client";

import {
  Delete02Icon,
  MoreHorizontalIcon,
  UnavailableIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { unstable_rethrow, useRouter } from "next/navigation";
import { startTransition, useLayoutEffect, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";

import { discardChanges } from "@/actions/posts/discardChanges";
import { publishPost } from "@/actions/posts/publishPost";
import { trashPost } from "@/actions/posts/trashPost";
import { unpublishPost } from "@/actions/posts/unpublishPost";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { missingToPublish, type PostValues } from "@/lib/validation/posts";
import { requestFailedMessage } from "@/utils/requestFailedMessage";
import { showErrorToast } from "@/utils/showErrorToast";

import { useTrashToast } from "../../../../_components/TrashToastProvider";
import type { State } from "../../../_components/PostState";
import { requestTimeout } from "../_hooks/useAutosave";

export function PostActions({
  id,
  state,
  canPublish,
  hasNewText,
  afterSaving,
  onTrashed,
}: {
  id: number;
  state: State;
  canPublish: boolean;
  hasNewText: boolean;
  afterSaving: (change: (isSaved: boolean) => Promise<void>) => Promise<void>;
  onTrashed: () => void;
}) {
  const router = useRouter();
  const showTrashToast = useTrashToast();
  const { control, reset, trigger } = useFormContext<PostValues>();
  const isIncomplete = useWatch({
    control,
    compute: (values: PostValues) => missingToPublish(values).length > 0,
  });
  // From the click, through the save it waits for, to the page that shows the result. A transition would hold back leaving the page all that time.
  const [waitingFor, setWaitingFor] = useState<
    "publish" | "discard" | "unpublish" | "trash" | null
  >(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const path = `/posts/${id}/edit`;
  const isDraft = state === "draft";
  const isWaiting = waitingFor !== null;
  const hasChanges = state === "changes" || hasNewText;

  // Next hides a page instead of unmounting it, so without this Back brings the menu back open.
  useLayoutEffect(() => () => setIsMenuOpen(false), []);

  // Not useAction: its callbacks stop with the page, and a change can end after the page was left.
  async function send<Data>(
    action: (
      id: number,
    ) => Promise<{ data?: Data; serverError?: string | undefined }>,
    onDone: () => void,
    onDoneLate?: () => void,
  ) {
    // Next sends an action to the page on screen, and only this one has these.
    if (location.pathname !== path) {
      showErrorToast(
        "Salió de la nota antes de que terminara. Inténtelo de nuevo.",
      );
      return undefined;
    }
    const answer = action(id);
    try {
      const { data, serverError } = await Promise.race([
        answer,
        // The next saves wait for this one, so an action that hangs must end as a failure.
        new Promise<never>((_, reject) => setTimeout(reject, requestTimeout)),
      ]);
      if (serverError) showErrorToast(serverError);
      else onDone();
      return data;
    } catch (error) {
      // An ended session: Next takes them to the login.
      unstable_rethrow(error);
      showErrorToast(requestFailedMessage);
      if (onDoneLate) {
        answer.then(
          ({ serverError }) => {
            if (!serverError) onDoneLate();
          },
          () => undefined,
        );
      }
      return undefined;
    }
  }

  async function wait(
    name: NonNullable<typeof waitingFor>,
    change: () => Promise<unknown>,
  ) {
    setWaitingFor(name);
    try {
      await change();
    } finally {
      // With the page the action answers with, or the buttons would turn on before it.
      startTransition(() => setWaitingFor(null));
    }
  }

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

  function unpublish() {
    return wait("unpublish", () =>
      send(unpublishPost, () => showDone("Nota despublicada")),
    );
  }

  function leaveTrashed() {
    onTrashed();
    showTrashToast(id);
    if (location.pathname === path) router.push("/posts");
  }

  function trash() {
    return wait("trash", () =>
      afterSaving(async (isSaved) => {
        // Only a text that can never be saved, such as a title over its limit, doesn't keep the post here.
        if (!isSaved && (await trigger())) return;
        // Late too: the post is in the Papelera all the same, and this page is its 404.
        await send(trashPost, leaveTrashed, leaveTrashed);
      }),
    );
  }

  return (
    <div className="flex items-center gap-2">
      <DropdownMenu open={isMenuOpen} onOpenChange={setIsMenuOpen}>
        <DropdownMenuTrigger
          disabled={isWaiting}
          render={
            <Button
              variant="outline"
              size="icon"
              focusableWhenDisabled
              aria-label="Más acciones"
            />
          }
        >
          {waitingFor === "unpublish" || waitingFor === "trash" ? (
            <Spinner />
          ) : (
            <HugeiconsIcon icon={MoreHorizontalIcon} strokeWidth={2} />
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          {canPublish && !isDraft ? (
            <>
              <DropdownMenuItem
                className="sm:hidden"
                disabled={!hasChanges}
                onClick={discard}
              >
                Descartar
              </DropdownMenuItem>
              <DropdownMenuItem onClick={unpublish}>
                <HugeiconsIcon
                  icon={UnavailableIcon}
                  strokeWidth={2}
                  aria-hidden
                />
                Despublicar
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          ) : null}
          <DropdownMenuItem variant="destructive" onClick={trash}>
            <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} aria-hidden />
            Eliminar
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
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
          disabled={isWaiting || isIncomplete || (!isDraft && !hasChanges)}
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
