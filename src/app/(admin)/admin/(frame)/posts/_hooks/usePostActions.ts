import { unstable_rethrow, useRouter } from "next/navigation";
import { startTransition, useState } from "react";

import { trashPost } from "@/actions/posts/trashPost";
import { unpublishPost } from "@/actions/posts/unpublishPost";
import { toast } from "@/components/ui/toast";
import { requestFailedMessage } from "@/utils/requestFailedMessage";
import { showErrorToast } from "@/utils/showErrorToast";

import { useTrashToast } from "../../_components/TrashToastProvider";

export const requestTimeout = 30_000;

export type WaitingFor = "publish" | "discard" | "unpublish" | "trash" | null;

// What staff do to a post from one of its pages, the one at `path`.
export function usePostActions({ id, path }: { id: number; path: string }) {
  const router = useRouter();
  const showTrashToast = useTrashToast();
  // From the click, through a save it may wait for, to the page that shows the result. A transition would hold back leaving the page all that time.
  const [waitingFor, setWaitingFor] = useState<WaitingFor>(null);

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
        // An action that hangs must end as a failure: the writing page's next saves wait for it.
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
    name: NonNullable<WaitingFor>,
    change: () => Promise<unknown>,
  ) {
    setWaitingFor(name);
    try {
      await change();
    } finally {
      // A transition, as the page the action answers with is: outside one, the buttons would turn on well before it.
      startTransition(() => setWaitingFor(null));
    }
  }

  function unpublish(onUnpublished?: () => void) {
    function tell() {
      toast.add({ type: "success", title: "Nota despublicada" });
      onUnpublished?.();
    }
    // Late too: the post left the site all the same.
    return wait("unpublish", () => send(unpublishPost, tell, tell));
  }

  function sendToTrash(onTrashed?: () => void) {
    function leave() {
      onTrashed?.();
      showTrashToast(id);
      if (location.pathname === path) router.push("/posts");
    }
    // Late too: the post is in the Papelera all the same, and this page is its 404.
    return send(trashPost, leave, leave);
  }

  return { waitingFor, wait, send, unpublish, sendToTrash };
}
