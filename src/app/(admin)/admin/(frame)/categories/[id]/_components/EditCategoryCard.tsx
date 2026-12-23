"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useHookFormAction } from "@next-safe-action/adapter-react-hook-form/hooks";
import { useRouter } from "next/navigation";
import { useId, useLayoutEffect, useTransition } from "react";
import { FormProvider } from "react-hook-form";

import { updateCategory } from "@/actions/categories/updateCategory";
import { CategoryFields } from "@/components/form/CategoryFields";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import {
  categorySchema,
  type CategoryValues,
} from "@/lib/validation/categories";
import { requestFailedMessage } from "@/utils/requestFailedMessage";
import { showErrorToast } from "@/utils/showErrorToast";

export function EditCategoryCard({
  id,
  values,
}: {
  id: number;
  values: CategoryValues;
}) {
  const formId = useId();
  const router = useRouter();
  const [isLeaving, startLeaving] = useTransition();
  const { form, action, resetFormAndAction } = useHookFormAction(
    updateCategory.bind(null, id),
    zodResolver(categorySchema),
    {
      formProps: {
        values,
        // Its own focus comes back on a timer, and takes it from someone already typing.
        shouldFocusError: false,
      },
      actionProps: {
        onSuccess: () => {
          toast.add({ type: "success", title: "Cambios guardados" });
        },
        onError: ({ error }) => {
          if (error.validationErrors) {
            form.setFocus("name");
            return;
          }
          showErrorToast(error.serverError ?? requestFailedMessage);
        },
        onNavigation: ({ navigationKind }) => {
          if (navigationKind !== "notFound") return;
          showErrorToast("La categoría ya no existe.");
          startLeaving(() => router.push("/categories"));
        },
      },
    },
  );

  // Next hides a page instead of unmounting it, so without this it opens again with what was typed.
  useLayoutEffect(() => () => resetFormAndAction(), [resetFormAndAction]);

  const isWaiting = action.isPending || isLeaving;

  return (
    <FormProvider {...form}>
      <Card>
        <CardHeader className="border-b">
          <CardTitle>Información general</CardTitle>
          <CardDescription>
            Cómo se ve en el menú del sitio y en Google.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            id={formId}
            noValidate
            onSubmit={form.handleSubmit(action.executeAsync, () =>
              form.trigger(undefined, { shouldFocus: true }),
            )}
          >
            <CategoryFields />
          </form>
        </CardContent>
        <CardFooter className="justify-end">
          <Button type="submit" form={formId} disabled={isWaiting}>
            {isWaiting ? <Spinner data-icon="inline-start" /> : null}
            Guardar
          </Button>
        </CardFooter>
      </Card>
    </FormProvider>
  );
}
