"use client";

import { useRouter } from "next/navigation";

import { PostMenu } from "../../_components/PostMenu";
import { usePostActions } from "../../_hooks/usePostActions";

export function OverviewMenu({
  id,
  siteUrl,
  isAdmin,
}: {
  id: number;
  siteUrl: string | null;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const path = `/posts/${id}`;
  const { waitingFor, isOnScreen, wait, unpublish, sendToTrash } =
    usePostActions({ id, path });

  // Not left to the page's redirect: Next keeps it with the hidden page, and it would fire again once the post is published.
  function openDraft() {
    if (isOnScreen()) router.replace(`${path}/edit`);
  }

  return (
    <PostMenu
      siteUrl={siteUrl}
      onUnpublish={
        isAdmin
          ? () => wait("unpublish", () => unpublish(openDraft))
          : undefined
      }
      onTrash={isAdmin ? () => wait("trash", sendToTrash) : undefined}
      waitingFor={waitingFor}
    />
  );
}
