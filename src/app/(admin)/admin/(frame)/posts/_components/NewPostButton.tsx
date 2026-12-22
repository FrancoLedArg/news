"use client";

import { Add01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useTransition } from "react";

import { createPost } from "@/actions/posts/createPost";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { requestFailedMessage } from "@/utils/requestFailedMessage";

export function NewPostButton() {
  const router = useRouter();
  const [isLeaving, startLeaving] = useTransition();
  const { execute, isPending } = useAction(createPost, {
    onSuccess: ({ data }) => {
      startLeaving(() => router.push(`/posts/${data.id}/edit`));
    },
    onError: ({ error }) => {
      toast.add({
        type: "error",
        title: error.serverError ?? requestFailedMessage,
        priority: "high",
      });
    },
  });
  const isWaiting = isPending || isLeaving;

  return (
    <Button disabled={isWaiting} onClick={() => execute()}>
      {isWaiting ? (
        <Spinner data-icon="inline-start" />
      ) : (
        <HugeiconsIcon
          icon={Add01Icon}
          strokeWidth={2}
          data-icon="inline-start"
          aria-hidden
        />
      )}
      Nueva nota
    </Button>
  );
}
