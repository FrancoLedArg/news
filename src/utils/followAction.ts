import { unstable_rethrow } from "next/navigation";

import { requestFailedMessage } from "./requestFailedMessage";
import { showErrorToast } from "./showErrorToast";

export const requestTimeout = 30_000;

// Not useAction's callbacks: they stop with the page, and an action can end after it was left.
export async function followAction<Data>(
  answer: Promise<{
    data?: Data;
    serverError?: string;
    validationErrors?: unknown;
  }>,
  onDone: (data: Data) => void,
) {
  const followed = answer.then(({ data, serverError, validationErrors }) => {
    if (serverError || validationErrors) {
      showErrorToast(serverError ?? requestFailedMessage);
    } else onDone(data as Data);
  });
  try {
    // The limit only stops the wait: a late answer is still followed.
    await Promise.race([
      followed,
      new Promise((_, reject) => setTimeout(reject, requestTimeout)),
    ]);
  } catch (error) {
    // An ended session: Next takes them to the login.
    unstable_rethrow(error);
    showErrorToast(requestFailedMessage);
  }
}
