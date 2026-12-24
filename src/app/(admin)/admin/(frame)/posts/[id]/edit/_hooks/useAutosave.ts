import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition, type RefObject } from "react";
import { useFormContext, useFormState } from "react-hook-form";
import { useDebouncedCallback } from "use-debounce";

import { toast } from "@/components/ui/toast";
import {
  saveAnswerSchema,
  type AutosaveValues,
  type PostValues,
  type SaveAnswer,
} from "@/lib/validation/posts";
import { showErrorToast } from "@/utils/showErrorToast";

import { requestTimeout } from "../../../_hooks/usePostActions";

const toastId = "autosave";

const failureTitles = {
  failed: "No se pudo guardar. Se reintentará.",
  invalid: "No se guardó: corrija los errores de la nota.",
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

// The photos the server refused leave their cards.
function takeOutPhotos(
  { root }: PostValues["body"],
  refused: number[],
): PostValues["body"] {
  const refusedIds = new Set(refused);
  return {
    root: {
      ...root,
      children: root.children.map((block) =>
        block.type === "photo" && block.image && refusedIds.has(block.image.id)
          ? // Left out, not null: so Lexical writes it, and the two texts are compared as written.
            { ...block, image: undefined }
          : block,
      ),
    },
  };
}

async function sendSave(
  id: number,
  values: AutosaveValues,
): Promise<{
  outcome: "saved" | keyof typeof failureTitles;
  answer?: SaveAnswer;
}> {
  try {
    const response = await fetch(`/api/posts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
      // The next saves wait for this one, so a connection that hangs must end as a failure.
      signal: AbortSignal.timeout(requestTimeout),
    });
    const { ok, status } = response;
    if (status === 200) {
      const answer = saveAnswerSchema.parse(await response.json());
      return { outcome: "saved", answer };
    }
    if (ok) return { outcome: "saved" };
    if (status === 404) return { outcome: "gone" };
    return { outcome: status === 401 ? "signedOut" : "failed" };
  } catch {
    return { outcome: "failed" };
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
    setValue,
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
          const { outcome, answer } = await sendSave(id, {
            ...parsed,
            staffId: writerId.current,
          });

          if (outcome === "saved") {
            const saved = { ...typed };
            if (answer?.refusedPhotos) {
              const { refusedPhotos } = answer;
              setValue("body", takeOutPhotos(getValues("body"), refusedPhotos));
              saved.body = takeOutPhotos(typed.body, refusedPhotos);
              showErrorToast(
                "Una foto del texto ya no existe. Agréguela de nuevo.",
              );
            }
            // Unless another was picked while the save was on its way.
            if (answer?.cover !== undefined) {
              if (getValues("cover")?.id === typed.cover?.id) {
                setValue("cover", answer.cover);
              }
              saved.cover = answer.cover;
              showErrorToast("La foto de portada ya no existe. Revísela.");
            }
            // A category was deleted meanwhile: the form takes what the post has now, over what was sent.
            if (answer?.categoryIds) {
              const { categoryIds } = answer;
              const before = typed.categoryIds;
              const current = getValues("categoryIds");
              // Who took the deleted one out while the save was on its way doesn't get the one in its place.
              const isDeletedKept = current.some(
                (item) => before.includes(item) && !categoryIds.includes(item),
              );
              const added = isDeletedKept
                ? categoryIds.filter((item) => !before.includes(item))
                : [];
              const kept = current.filter(
                (item) => !before.includes(item) || categoryIds.includes(item),
              );
              // Each once and in the answer's order, so the same categories are not saved again.
              setValue(
                "categoryIds",
                [...new Set([...kept, ...added])].sort((a, b) => a - b),
              );
              saved.categoryIds = categoryIds;
            }
            resetDefaultValues(saved);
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
          if (!isTrashed.current) showFailure("invalid");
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
