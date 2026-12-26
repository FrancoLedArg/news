import { useRouter } from "next/navigation";
import { startTransition, useLayoutEffect, useState } from "react";

import { trashPost } from "@/actions/posts/trashPost";
import { unpublishPost } from "@/actions/posts/unpublishPost";
import { toast } from "@/components/ui/toast";
import { followAction } from "@/utils/followAction";
import { showErrorToast } from "@/utils/showErrorToast";

import { useTrashToast } from "../../_components/TrashToastProvider";

export type WaitingFor = "publish" | "discard" | "unpublish" | "trash" | null;

// What staff do to a post from one of its pages, the one at `path`.
export function usePostActions({ id, path }: { id: number; path: string }) {
  const router = useRouter();
  const showTrashToast = useTrashToast();
  // From the click to the page that shows the result. A transition would hold back leaving the page.
  const [waitingFor, setWaitingFor] = useState<WaitingFor>(null);
  const [isTrashed, setIsTrashed] = useState(false);

  // Until Next hides the page: Deshacer can bring its post back.
  useLayoutEffect(() => () => setIsTrashed(false), []);

  function isOnScreen() {
    return location.pathname === path;
  }

  async function send<Data>(
    action: (id: number) => Parameters<typeof followAction<Data>>[0],
    onDone: (data: Data) => void,
  ) {
    // Next sends an action to the page on screen, and only this one has these.
    if (!isOnScreen()) {
      showErrorToast(
        "Salió de la nota antes de que terminara. Inténtelo de nuevo.",
      );
      return;
    }
    await followAction(action(id), onDone);
  }

  async function wait(
    name: NonNullable<WaitingFor>,
    change: () => Promise<void>,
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
    return send(unpublishPost, () => {
      toast.add({ type: "success", title: "Nota despublicada" });
      onUnpublished?.();
    });
  }

  function sendToTrash() {
    return send(trashPost, () => {
      showTrashToast(id);
      if (!isOnScreen()) return;
      setIsTrashed(true);
      router.push("/posts");
    });
  }

  return {
    waitingFor: isTrashed ? "trash" : waitingFor,
    isOnScreen,
    wait,
    send,
    unpublish,
    sendToTrash,
  };
}
