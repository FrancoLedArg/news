"use client";

import { unstable_rethrow } from "next/navigation";
import { createContext, use, type ReactNode } from "react";

import { undoTrashPost } from "@/actions/posts/undoTrashPost";
import { toast } from "@/components/ui/toast";
import { requestFailedMessage } from "@/utils/requestFailedMessage";
import { showErrorToast } from "@/utils/showErrorToast";

const TrashToastContext = createContext<((postId: number) => void) | null>(
  null,
);

export function useTrashToast() {
  const show = use(TrashToastContext);
  if (!show) throw new Error("useTrashToast needs a TrashToastProvider.");
  return show;
}

// In the frame: Next sends an action to the page on screen, and the toast can outlast the page that showed it.
export function TrashToastProvider({ children }: { children: ReactNode }) {
  return (
    <TrashToastContext value={showTrashToast}>{children}</TrashToastContext>
  );
}

function showTrashToast(postId: number) {
  const toastId = toast.add({
    title: "Nota enviada a la Papelera",
    timeout: 10_000,
    actionProps: {
      children: "Deshacer",
      onClick: () => {
        toast.close(toastId);
        void undo(postId);
      },
    },
  });
}

async function undo(postId: number) {
  try {
    const { serverError } = await undoTrashPost(postId);
    if (serverError) showErrorToast(serverError);
    else toast.add({ type: "success", title: "Nota recuperada" });
  } catch (error) {
    // An ended session: Next takes them to the login.
    unstable_rethrow(error);
    showErrorToast(requestFailedMessage);
  }
}
