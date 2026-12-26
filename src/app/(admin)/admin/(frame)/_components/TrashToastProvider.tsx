"use client";

import { createContext, use, type ReactNode } from "react";

import { undoTrashPost } from "@/actions/posts/undoTrashPost";
import { toast } from "@/components/ui/toast";
import { followAction } from "@/utils/followAction";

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
        void followAction(undoTrashPost(postId), () =>
          toast.add({ type: "success", title: "Nota recuperada" }),
        );
      },
    },
  });
}
