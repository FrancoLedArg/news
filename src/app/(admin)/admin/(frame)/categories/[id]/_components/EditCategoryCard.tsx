"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useHookFormAction } from "@next-safe-action/adapter-react-hook-form/hooks";
import { useRouter } from "next/navigation";
import { useId, useLayoutEffect, useTransition } from "react";
import { FormProvider } from "react-hook-form";

import { updateCategory } from "@/actions/categories/updateCategory";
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

import { CategoryFields } from "../../_components/CategoryFields";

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
  const { form, action, handleSubmitWithAction, resetFormAndAction } =
    useHookFormAction(
      updateCategory.bind(null, id),
      zodResolver(categorySchema),
      {
        formProps: { values },
        actionProps: {
          onSuccess: () => {
            toast.add({ type: "success", title: "Cambios guardados" });
          },
          onError: ({ error }) => {
            if (error.validationErrors) return;
            toast.add({
              type: "error",
              title:
                error.serverError ??
                "No se pudo completar el pedido. Inténtelo de nuevo.",
              priority: "high",
            });
          },
          onNavigation: ({ navigationKind }) => {
            if (navigationKind !== "notFound") return;
            toast.add({
              type: "error",
              title: "La categoría ya no existe.",
              priority: "high",
            });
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
          <form id={formId} noValidate onSubmit={handleSubmitWithAction}>
            <CategoryFields />
          </form>
        </CardContent>
        <CardFooter className="justify-end">
          <Button type="submit" form={formId} disabled={isWaiting}>
            {isWaiting ? (
              <Spinner data-icon="inline-start" aria-label="Espere" />
            ) : null}
            Guardar
          </Button>
        </CardFooter>
      </Card>
    </FormProvider>
  );
}
