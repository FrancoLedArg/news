"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useHookFormAction } from "@next-safe-action/adapter-react-hook-form/hooks";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { FormProvider } from "react-hook-form";

import { createCategory } from "@/actions/categories/createCategory";
import { TextareaField } from "@/components/TextareaField";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import {
  categorySchema,
  descriptionMaxLength,
  type CategoryValues,
} from "@/lib/validation/categories";

export function CategoryForm() {
  const router = useRouter();
  const [isLeaving, startLeaving] = useTransition();
  const { form, action, handleSubmitWithAction, resetFormAndAction } =
    useHookFormAction(createCategory, zodResolver(categorySchema), {
      formProps: { defaultValues: { name: "", description: "" } },
      actionProps: {
        onSuccess: () => {
          toast.add({ type: "success", title: "Categoría creada" });
          // Next keeps the page's state after leaving it, so the next new category would start filled in.
          resetFormAndAction();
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
      },
    });

  const isWaiting = action.isPending || isLeaving;

  return (
    <FormProvider {...form}>
      <form
        noValidate
        onSubmit={handleSubmitWithAction}
        className="flex max-w-3xl flex-col gap-8 p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-3xl font-semibold">Nueva categoría</h1>
          <Button type="submit" size="lg" disabled={isWaiting}>
            {isWaiting ? (
              <Spinner data-icon="inline-start" aria-label="Espere" />
            ) : null}
            Guardar
          </Button>
        </div>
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
    </FormProvider>
  );
}
