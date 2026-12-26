import { startTransition, useState } from "react";

import type { deletePostsForever } from "@/actions/posts/deletePostsForever";
import type { restorePosts } from "@/actions/posts/restorePosts";
import { toast } from "@/components/ui/toast";
import { followAction } from "@/utils/followAction";

export function useTrashAction(
  action: typeof restorePosts | typeof deletePostsForever,
  doneTitle: (count: number) => string,
) {
  // Not useAction's, which lasts until the action answers, past the limit that says to try again.
  const [isPending, setIsPending] = useState(false);

  async function run(ids: number[]) {
    setIsPending(true);
    try {
      await followAction(action(ids), ({ count }) =>
        toast.add({ type: "success", title: doneTitle(count) }),
      );
    } finally {
      // A transition, as the page the action answers with is.
      startTransition(() => setIsPending(false));
    }
  }

  return { run, isPending };
}
