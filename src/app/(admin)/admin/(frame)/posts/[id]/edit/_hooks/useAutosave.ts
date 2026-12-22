import { useRouter } from "next/navigation";
import { useEffect, useRef, type RefObject } from "react";
import { useFormContext, useFormState } from "react-hook-form";
import { useDebouncedCallback } from "use-debounce";

import { toast } from "@/components/ui/toast";
import type { AutosaveValues, PostValues } from "@/lib/validation/posts";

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
      signal: AbortSignal.timeout(30_000),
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
  const lastSave = useRef(Promise.resolve());

  const save = useDebouncedCallback(
    () => {
      if (!isUnsaved) return;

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
            router.refresh();
            return;
          }
          showFailure(outcome);
          // A post that is gone has nothing to retry.
          if (outcome !== "gone") setError("root.server", { type: outcome });
        },
        () => showFailure("failed"),
      );
      lastSave.current = lastSave.current.then(() => submit());
    },
    2000,
    { maxWait: 10_000, flushOnExit: true },
  );

  useEffect(
    () => subscribe({ formState: { values: true }, callback: () => save() }),
    [subscribe, save],
  );

  // Also on coming back to the page, whose effects stop while it is hidden.
  useEffect(() => {
    if (failure) save();
  }, [failure, save]);

  return { save, isUnsaved };
}
