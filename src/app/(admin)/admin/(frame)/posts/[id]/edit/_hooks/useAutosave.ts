import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition, type RefObject } from "react";
import { useFormContext, useFormState } from "react-hook-form";
import { useDebouncedCallback } from "use-debounce";

import { toast } from "@/components/ui/toast";
import type { AutosaveValues, PostValues } from "@/lib/validation/posts";

import { requestTimeout } from "../../../_hooks/usePostActions";

const toastId = "autosave";

const failureTitles = {
  failed: "No se pudo guardar. Se reintentará.",
  signedOut:
    "Su sesión terminó. Entre de nuevo en otra pestaña para guardar la nota.",
  gone: "La nota ya no existe.",
};

function showFailure(outcome: keyof typeof failureTitles) {
  toast.add({
    id: toastId,
    type: "error",
    title: failureTitles[outcome],
    priority: "high",
  });
}

async function sendSave(id: number, values: AutosaveValues) {
  try {
    const { ok, status } = await fetch(`/api/posts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
      // The next saves wait for this one, so a connection that hangs must end as a failure.
      signal: AbortSignal.timeout(requestTimeout),
    });
    if (ok) return "saved";
    if (status === 404) return "gone";
    return status === 401 ? "signedOut" : "failed";
  } catch {
    return "failed";
  }
}

export function useAutosave(id: number, writerId: RefObject<number>) {
  const router = useRouter();
  const [isRefreshing, startRefreshing] = useTransition();
  const {
    control,
    getValues,
    handleSubmit,
    resetDefaultValues,
    setError,
    subscribe,
  } = useFormContext<PostValues>();
  const { isDirty, isSubmitting, errors } = useFormState({ control });
  const failure = errors.root?.server;
  // While a save is on its way or got no answer, going back to the old text is a change too.
  const isUnsaved = isDirty || isSubmitting || !!failure;

  // Each save waits for the one before, so an older one never lands on a newer one. Not useActionState, which would hold back leaving the page too.
  const lastSave = useRef(Promise.resolve(true));
  // Until this page is opened again: a save that comes late says nothing, and its text waits in the form for Deshacer.
  const isTrashed = useRef(false);

  const save = useDebouncedCallback(
    () => {
      if (!isUnsaved) {
        toast.close(toastId);
        return;
      }

      const submit = handleSubmit(
        async (parsed) => {
          // Not the trimmed values: a space just typed would count as unsaved.
          const typed = getValues();
          const outcome = await sendSave(id, {
            ...parsed,
            staffId: writerId.current,
          });

          if (outcome === "saved") {
            resetDefaultValues(typed);
            toast.close(toastId);
            startRefreshing(() => router.refresh());
            return true;
          }
          if (!isTrashed.current) showFailure(outcome);
          // A post that is gone has nothing to retry, unless Deshacer brings it back.
          if (outcome !== "gone" || isTrashed.current) {
            setError("root.server", { type: outcome });
          }
          return false;
        },
        () => {
          if (!isTrashed.current) showFailure("failed");
        },
      );
      lastSave.current = lastSave.current.then(
        async () => (await submit()) ?? false,
      );
    },
    2000,
    { maxWait: 10_000, flushOnExit: true },
  );

  useEffect(
    () => subscribe({ formState: { values: true }, callback: () => save() }),
    [subscribe, save],
  );

  // Before the retry below: on coming back the post is out of the Papelera, and a save that fails must say so.
  useEffect(() => {
    isTrashed.current = false;
  }, []);

  // Also on coming back to the page, whose effects stop while it is hidden.
  useEffect(() => {
    if (failure) save();
  }, [failure, save]);

  // For what depends on the text saved: the saves asked for until now go before it, each with the text on screen when its turn comes, and the later ones go after it.
  function afterSaving(change: (isSaved: boolean) => Promise<void>) {
    const isOnItsWay = isSubmitting && !save.isPending();
    if (isUnsaved && !isOnItsWay) {
      save();
      save.flush();
    }
    const done = lastSave.current.then((isSaved) =>
      change(isSaved || !isUnsaved),
    );
    lastSave.current = done.then(
      () => true,
      () => true,
    );
    return done;
  }

  function onTrashed() {
    isTrashed.current = true;
    toast.close(toastId);
  }

  return { save, afterSaving, onTrashed, isUnsaved, isRefreshing };
}
