"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { useFormContext, useFormState } from "react-hook-form";
import { useDebouncedCallback } from "use-debounce";

import { toast } from "@/components/ui/toast";
import type { PostValues } from "@/lib/validation/posts";

function showFailure(title: string) {
  toast.add({ id: "autosave", type: "error", title, priority: "high" });
}

function showFailed() {
  showFailure("No se pudo guardar. Se reintentará.");
}

async function sendSave(id: number, values: PostValues) {
  try {
    const { ok, status } = await fetch(`/api/posts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
      // The next saves wait for this one, so a connection that hangs must end as a failure.
      signal: AbortSignal.timeout(30_000),
    });
    if (ok) return "saved";
    return status === 404 ? "gone" : "failed";
  } catch {
    return "failed";
  }
}

// The fields are its children, so its own state never renders them again.
export function Autosave({
  id,
  values,
  children,
}: {
  id: number;
  values: PostValues;
  children: ReactNode;
}) {
  const router = useRouter();
  const { bfcacheId } = router;
  const {
    control,
    getValues,
    handleSubmit,
    reset,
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

  const openedAs = useRef(bfcacheId);

  const save = useDebouncedCallback(
    () => {
      if (!isUnsaved) return;

      const submit = handleSubmit(async (parsed) => {
        // Not the trimmed values: a space just typed would count as unsaved.
        const typed = getValues();
        const status = await sendSave(id, parsed);

        if (status === "gone") showFailure("La nota ya no existe.");
        else if (status === "failed") {
          showFailed();
          setError("root.server", { type: status });
        } else {
          resetDefaultValues(typed);
          router.refresh();
        }
      }, showFailed);
      lastSave.current = lastSave.current.then(() => submit());
    },
    2000,
    { maxWait: 10_000, flushOnExit: true },
  );

  useEffect(
    () => subscribe({ formState: { values: true }, callback: () => save() }),
    [subscribe, save],
  );

  // Next keeps the form of a page that was left. Opened again by a link, it shows what is saved, unless something never was.
  useEffect(() => {
    if (openedAs.current === bfcacheId) return;
    openedAs.current = bfcacheId;
    if (!isUnsaved) reset(values);
  }, [bfcacheId, isUnsaved, reset, values]);

  // Also on coming back to the page, whose effects stop while it is hidden.
  useEffect(() => {
    if (failure) save();
  }, [failure, save]);

  useEffect(() => {
    if (!isUnsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isUnsaved]);

  return (
    // Leaving a field saves at once, so what is done next never overtakes the text.
    <div className="flex flex-1 flex-col" onBlur={() => save.flush()}>
      {children}
    </div>
  );
}
