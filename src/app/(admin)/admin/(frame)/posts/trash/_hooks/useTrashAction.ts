import { unstable_rethrow, useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";

import type { deletePostsForever } from "@/actions/posts/deletePostsForever";
import type { restorePosts } from "@/actions/posts/restorePosts";
import { toast } from "@/components/ui/toast";
import { requestFailedMessage } from "@/utils/requestFailedMessage";
import { showErrorToast } from "@/utils/showErrorToast";

export function useTrashAction(
  action: typeof restorePosts | typeof deletePostsForever,
  doneTitle: (count: number) => string,
) {
  const router = useRouter();
  const { executeAsync, isPending } = useAction(action);

  // Awaited, not onSuccess: when the last posts go, what called this can go with them, and its callbacks too.
  async function run(ids: number[]) {
    try {
      const { data, serverError } = await executeAsync(ids);
      if (data) {
        toast.add({ type: "success", title: doneTitle(data.count) });
        return true;
      }
      showErrorToast(serverError ?? requestFailedMessage);
      // The posts on screen are no longer the ones there.
      router.refresh();
    } catch (error) {
      // An ended session: Next takes them to the login.
      unstable_rethrow(error);
      showErrorToast(requestFailedMessage);
    }
    return false;
  }

  return { run, isPending };
}
