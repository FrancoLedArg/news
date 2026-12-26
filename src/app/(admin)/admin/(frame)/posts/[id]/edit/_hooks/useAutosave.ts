import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { useFormContext, useFormState } from "react-hook-form";
import { useDebouncedCallback } from "use-debounce";

import { toast } from "@/components/ui/toast";
import {
  saveAnswerSchema,
  type AutosaveValues,
  type PostValues,
  type SaveAnswer,
} from "@/lib/validation/posts";
import { requestTimeout } from "@/utils/followAction";
import { showErrorToast } from "@/utils/showErrorToast";

export const autosaveToastId = "autosave";

const failureTitles: Partial<Record<number, string>> = {
  401: "Su sesión terminó. Entre de nuevo en otra pestaña para guardar la nota.",
  404: "La nota ya no existe.",
};

// Told when the server stored something else.
const storedNotices = {
  body: "Una foto del texto ya no existe. Agréguela de nuevo.",
  cover: "La foto de portada ya no existe. Revísela.",
  categoryIds: "Una categoría ya no existe. Revise las categorías.",
};

function showFailure(title: string) {
  toast.add({ id: autosaveToastId, type: "error", title, priority: "high" });
}

async function sendSave(
  id: number,
  values: AutosaveValues,
): Promise<{ status: number; stored?: SaveAnswer }> {
  try {
    const response = await fetch(`/api/posts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
      // The next saves wait for this one, so a connection that hangs must end as a failure.
      signal: AbortSignal.timeout(requestTimeout),
    });
    const { ok, status } = response;
    if (!ok) return { status };
    // Empty when the post has what was sent.
    const answer: unknown = status === 200 ? await response.json() : {};
    return { status, stored: saveAnswerSchema.parse(answer) };
  } catch {
    // No answer, or half of one.
    return { status: 0 };
  }
}

export function useAutosave(id: number, staffId: number) {
  const router = useRouter();
  const [isRefreshing, startRefreshing] = useTransition();
  const {
    control,
    getFieldState,
    getValues,
    handleSubmit,
    resetDefaultValues,
    resetField,
    setError,
    subscribe,
  } = useFormContext<PostValues>();
  const { isDirty, isSubmitting, errors } = useFormState({ control });
  const failure = errors.root?.server;
  // While a save is on its way or got no answer, going back to the old text is a change too.
  const isUnsaved = isDirty || isSubmitting || !!failure;

  // Each save waits for the one before, so an older one never lands on a newer one.
  const lastSave = useRef(Promise.resolve(true));
  // One waits at most: it takes the text on screen when its turn comes.
  const isOneWaiting = useRef(false);

  const save = useDebouncedCallback(
    () => {
      if (!isUnsaved) {
        toast.close(autosaveToastId);
        return;
      }
      if (isOneWaiting.current) return;

      const submit = handleSubmit(
        async (parsed) => {
          // Not the trimmed values: a space just typed would count as unsaved.
          const sent = structuredClone(getValues());
          const { status, stored } = await sendSave(id, {
            ...parsed,
            staffId,
          });

          if (!stored) {
            showFailure(
              failureTitles[status] ?? "No se pudo guardar. Se reintentará.",
            );
            // A post that is gone has nothing to retry.
            if (status !== 404) {
              setError("root.server", { type: String(status) });
            }
            return false;
          }

          resetDefaultValues(sent);
          for (const name of ["body", "cover", "categoryIds"] as const) {
            const value = stored[name];
            if (value === undefined) continue;
            // Changed while the save was on its way: it goes with the next one.
            if (getFieldState(name).isDirty) continue;
            showErrorToast(storedNotices[name]);
            resetField(name, { defaultValue: value });
          }
          toast.close(autosaveToastId);
          startRefreshing(() => router.refresh());
          return true;
        },
        () => showFailure("No se guardó: corrija los errores de la nota."),
      );
      isOneWaiting.current = true;
      lastSave.current = lastSave.current.then(async () => {
        isOneWaiting.current = false;
        return (await submit()) ?? false;
      });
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

  // The saves asked for until now go before it, and the later ones after it.
  function afterSaving(change: (isSaved: boolean) => Promise<void>) {
    // A text refused by a 404 is waiting for no save, and the post can be back.
    if (isUnsaved && !isSubmitting) save();
    save.flush();
    const done = lastSave.current.then((isSaved) =>
      change(isSaved || !isUnsaved),
    );
    lastSave.current = done.then(
      () => true,
      () => true,
    );
    return done;
  }

  return { save, afterSaving, isUnsaved, isRefreshing };
}
