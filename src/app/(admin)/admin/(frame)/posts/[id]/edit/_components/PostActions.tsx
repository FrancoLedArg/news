"use client";

import {
  MoreHorizontalIcon,
  UnavailableIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { unstable_rethrow } from "next/navigation";
import { startTransition, useLayoutEffect, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";

import { discardChanges } from "@/actions/posts/discardChanges";
import { publishPost } from "@/actions/posts/publishPost";
import { unpublishPost } from "@/actions/posts/unpublishPost";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { missingToPublish, type PostValues } from "@/lib/validation/posts";
import { requestFailedMessage } from "@/utils/requestFailedMessage";

import type { State } from "../../../_components/PostState";
import { requestTimeout } from "../_hooks/useAutosave";

export function PostActions({
  id,
  state,
  hasNewText,
  afterSaving,
}: {
  id: number;
  state: State;
  hasNewText: boolean;
  afterSaving: (change: (isSaved: boolean) => Promise<void>) => Promise<void>;
}) {
  const { control, reset } = useFormContext<PostValues>();
  const isIncomplete = useWatch({
    control,
    compute: (values: PostValues) => missingToPublish(values).length > 0,
  });
  // From the click, through the save it waits for, to the page that shows the result. A transition would hold back leaving the page all that time.
  const [waitingFor, setWaitingFor] = useState<
    "publish" | "discard" | "unpublish" | null
  >(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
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
    doneTitle: string,
  ) {
    // Next sends an action to the page on screen, and only this one has these.
    if (location.pathname !== `/posts/${id}/edit`) {
      showError("Salió de la nota antes de que terminara. Inténtelo de nuevo.");
      return undefined;
    }
    try {
      const { data, serverError } = await Promise.race([
        action(id),
        // The next saves wait for this one, so an action that hangs must end as a failure.
        new Promise<never>((_, reject) => setTimeout(reject, requestTimeout)),
      ]);
      if (serverError) showError(serverError);
      else toast.add({ type: "success", title: doneTitle });
      return data;
    } catch (error) {
      // An ended session: Next takes them to the login.
      unstable_rethrow(error);
      showError(requestFailedMessage);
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
        await send(
          publishPost,
          isDraft ? "Nota publicada" : "Cambios publicados",
        );
      }),
    );
  }

  function discard() {
    return wait("discard", () =>
      afterSaving(async () => {
        const published = await send(discardChanges, "Cambios descartados");
        if (published) reset(published);
      }),
    );
  }

  function unpublish() {
    return wait("unpublish", () => send(unpublishPost, "Nota despublicada"));
  }

  return (
    <div className="flex items-center gap-2">
      {isDraft ? null : (
        <>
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
              {waitingFor === "unpublish" ? (
                <Spinner />
              ) : (
                <HugeiconsIcon icon={MoreHorizontalIcon} strokeWidth={2} />
              )}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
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
            </DropdownMenuContent>
          </DropdownMenu>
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
        </>
      )}
      <Button
        focusableWhenDisabled
        disabled={isWaiting || isIncomplete || (!isDraft && !hasChanges)}
        onClick={publish}
      >
        {waitingFor === "publish" ? <Spinner data-icon="inline-start" /> : null}
        {isDraft ? "Publicar" : "Publicar cambios"}
      </Button>
    </div>
  );
}

function showError(title: string) {
  toast.add({ type: "error", title, priority: "high" });
}
