"use client";

import { Delete02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useHookFormAction } from "@next-safe-action/adapter-react-hook-form/hooks";
import { useRouter } from "next/navigation";
import { useId, useLayoutEffect, useState, useTransition } from "react";
import { FormProvider } from "react-hook-form";

import { deleteCategory } from "@/actions/categories/deleteCategory";
import type { SelectOption } from "@/components/form/SelectPopup";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FieldSet } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import {
  deleteCategorySchema,
  type DeleteCategoryValues,
} from "@/lib/validation/categories";
import { requestFailedMessage } from "@/utils/requestFailedMessage";
import { showErrorToast } from "@/utils/showErrorToast";

import { MovePostsFields, type CategoryUse } from "./MovePostsFields";

const nothingPicked: DeleteCategoryValues = { moveToId: null };

export function DeleteCategoryCard({
  id,
  name,
  slug,
  use,
  others,
}: {
  id: number;
  name: string;
  slug: string;
  use: CategoryUse;
  others: SelectOption[];
}) {
  const formId = useId();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isNavigating, startNavigating] = useTransition();
  const { form, action, handleSubmitWithAction, resetFormAndAction } =
    useHookFormAction(
      deleteCategory.bind(null, id),
      zodResolver(deleteCategorySchema),
      {
        formProps: { values: nothingPicked },
        actionProps: {
          onSuccess: () => {
            toast.add({ type: "success", title: "Categoría eliminada" });
            startNavigating(() => router.push("/categories"));
          },
          onError: ({ error }) => {
            // The posts or the categories are not the ones this page was drawn with.
            startNavigating(() => router.refresh());
            if (error.validationErrors) {
              // The pick may be of a category that is gone.
              form.resetField("moveToId", { keepError: true });
              return;
            }
            setIsOpen(false);
            showErrorToast(error.serverError ?? requestFailedMessage);
          },
          onNavigation: ({ navigationKind }) => {
            if (navigationKind !== "notFound") return;
            showErrorToast("La categoría ya no existe.");
            startNavigating(() => router.push("/categories"));
          },
        },
      },
    );

  // Next hides a page instead of unmounting it, so without this Back and Forward bring the question back.
  useLayoutEffect(
    () => () => {
      setIsOpen(false);
      resetFormAndAction();
    },
    [resetFormAndAction],
  );

  const isWaiting = action.isPending || isNavigating;
  const used = {
    warning:
      "Deja de verse en el menú, y sus notas y sus direcciones pasan a otra categoría. No se puede deshacer.",
    question: `Tiene ${use.postCount === 1 ? "1 nota" : `${use.postCount} notas`}, contando borradores, versiones anteriores y la Papelera.`,
  };
  // What the card and its box say and ask, in each of the three cases.
  const box =
    use.postCount === 0
      ? {
          warning:
            "Deja de verse en el menú y sus direcciones dejan de funcionar. No se puede deshacer.",
          question: "Deja de verse en el menú.",
          fields: null,
          confirm: "Eliminar",
        }
      : others.length === 0
        ? {
            ...used,
            fields: (
              <p>No hay otra categoría a la que pasarlas. Cree una primero.</p>
            ),
            confirm: null,
          }
        : {
            ...used,
            fields: (
              <MovePostsFields
                name={name}
                slug={slug}
                use={use}
                others={others}
              />
            ),
            confirm: "Pasar y eliminar",
          };

  return (
    <Card className="ring-destructive-edge/40">
      <CardHeader>
        <CardTitle>Eliminar categoría</CardTitle>
        <CardDescription>{box.warning}</CardDescription>
      </CardHeader>
      <CardFooter className="justify-end">
        <AlertDialog
          open={isOpen}
          onOpenChange={(open) => {
            if (!isWaiting) setIsOpen(open);
          }}
          onOpenChangeComplete={(open) => {
            if (!open) resetFormAndAction();
          }}
        >
          <AlertDialogTrigger render={<Button variant="destructive" />}>
            <HugeiconsIcon
              icon={Delete02Icon}
              strokeWidth={2}
              data-icon="inline-start"
              aria-hidden
            />
            Eliminar
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Eliminar {name}?</AlertDialogTitle>
              <AlertDialogDescription>{box.question}</AlertDialogDescription>
            </AlertDialogHeader>
            <FormProvider {...form}>
              <form
                id={formId}
                noValidate
                onSubmit={handleSubmitWithAction}
                className="min-w-0 empty:hidden"
              >
                {box.fields ? (
                  // Not the whole wait: after a refusal the field takes the focus while the page refreshes.
                  <FieldSet
                    disabled={action.isExecuting || action.hasSucceeded}
                    className="disabled:[&_button]:cursor-not-allowed disabled:[&_button]:opacity-40"
                  >
                    {box.fields}
                  </FieldSet>
                ) : null}
              </form>
            </FormProvider>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isWaiting}>
                Cancelar
              </AlertDialogCancel>
              {box.confirm ? (
                <AlertDialogAction
                  type="submit"
                  form={formId}
                  variant="destructive"
                  // So the focus stays on it while it waits.
                  focusableWhenDisabled
                  disabled={isWaiting}
                >
                  {isWaiting ? <Spinner data-icon="inline-start" /> : null}
                  {box.confirm}
                </AlertDialogAction>
              ) : null}
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardFooter>
    </Card>
  );
}
