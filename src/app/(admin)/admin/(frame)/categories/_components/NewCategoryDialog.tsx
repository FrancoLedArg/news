"use client";

import { Add01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useHookFormAction } from "@next-safe-action/adapter-react-hook-form/hooks";
import { startTransition, useId, useLayoutEffect, useState } from "react";
import { FormProvider } from "react-hook-form";

import { createCategory } from "@/actions/categories/createCategory";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { categorySchema } from "@/lib/validation/categories";

import { CategoryFields } from "./CategoryFields";

const emptyCategory = { name: "", description: "" };

export function NewCategoryDialog() {
  const formId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const { form, action, handleSubmitWithAction, resetFormAndAction } =
    useHookFormAction(createCategory, zodResolver(categorySchema), {
      formProps: { values: emptyCategory },
      actionProps: {
        onSuccess: () => {
          startTransition(() => setIsOpen(false));
          toast.add({ type: "success", title: "Categoría creada" });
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

  // Next hides a page instead of unmounting it, so without this the dialog opens again with what was typed.
  useLayoutEffect(
    () => () => {
      setIsOpen(false);
      resetFormAndAction();
    },
    [resetFormAndAction],
  );

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!action.isPending) setIsOpen(open);
      }}
      onOpenChangeComplete={(open) => {
        if (!open) resetFormAndAction();
      }}
    >
      <DialogTrigger render={<Button />}>
        <HugeiconsIcon
          icon={Add01Icon}
          strokeWidth={2}
          data-icon="inline-start"
          aria-hidden
        />
        Nueva categoría
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nueva categoría</DialogTitle>
          <DialogDescription>
            Sale en el menú del sitio y en Google.
          </DialogDescription>
        </DialogHeader>
        <FormProvider {...form}>
          <form id={formId} noValidate onSubmit={handleSubmitWithAction}>
            <CategoryFields />
          </form>
        </FormProvider>
        <DialogFooter>
          <DialogClose
            render={<Button variant="outline" />}
            disabled={action.isPending}
          >
            Cancelar
          </DialogClose>
          <Button type="submit" form={formId} disabled={action.isPending}>
            {action.isPending ? (
              <Spinner data-icon="inline-start" aria-label="Espere" />
            ) : null}
            Crear
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
