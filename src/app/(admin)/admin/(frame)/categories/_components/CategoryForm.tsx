"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useHookFormAction } from "@next-safe-action/adapter-react-hook-form/hooks";
import { useRouter } from "next/navigation";
import { useId, useLayoutEffect, useTransition } from "react";
import { FormProvider } from "react-hook-form";

import type { createCategory } from "@/actions/categories/createCategory";
import { TextareaField } from "@/components/TextareaField";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import {
  categorySchema,
  descriptionMaxLength,
  type CategoryValues,
} from "@/lib/validation/categories";

export function CategoryForm({
  action: saveCategory,
  values,
  savedMessage,
}: {
  action: typeof createCategory;
  values: CategoryValues;
  savedMessage: string;
}) {
  const formId = useId();
  const router = useRouter();
  const [isLeaving, startLeaving] = useTransition();
  const { form, action, handleSubmitWithAction, resetFormAndAction } =
    useHookFormAction(saveCategory, zodResolver(categorySchema), {
      formProps: { values },
      actionProps: {
        onSuccess: () => {
          toast.add({ type: "success", title: savedMessage });
          startLeaving(() => router.push("/categories"));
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
    });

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
            <FieldGroup>
              <TextField<CategoryValues>
                name="name"
                label="Nombre"
                autoComplete="off"
              />
              <TextareaField<CategoryValues>
                name="description"
                label="Descripción (opcional)"
                help="Sale debajo del nombre y en Google."
                maxLength={descriptionMaxLength}
              />
            </FieldGroup>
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
