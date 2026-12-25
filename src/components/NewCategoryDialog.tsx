"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useHookFormAction } from "@next-safe-action/adapter-react-hook-form/hooks";
import {
  startTransition,
  useId,
  useLayoutEffect,
  useState,
  type ReactNode,
} from "react";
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
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { categorySchema } from "@/lib/validation/categories";
import { requestFailedMessage } from "@/utils/requestFailedMessage";
import { showErrorToast } from "@/utils/showErrorToast";

import { CategoryFields } from "./form/CategoryFields";

const emptyCategory = { name: "", description: "" };

export function NewCategoryDialog({
  onCreated,
  children,
}: {
  onCreated?: (id: number) => void;
  children: ReactNode;
}) {
  const formId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const { form, action, resetFormAndAction } = useHookFormAction(
    createCategory,
    zodResolver(categorySchema),
    {
      formProps: {
        values: emptyCategory,
        // Its own focus comes back on a timer, and takes it from someone already typing.
        shouldFocusError: false,
      },
      actionProps: {
        onSuccess: ({ data }) => {
          onCreated?.(data.id);
          startTransition(() => setIsOpen(false));
          toast.add({ type: "success", title: "Categoría creada" });
        },
        onError: ({ error }) => {
          if (error.validationErrors) {
            form.setFocus("name");
            return;
          }
          showErrorToast(error.serverError ?? requestFailedMessage);
        },
      },
    },
  );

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
      {children}
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nueva categoría</DialogTitle>
          <DialogDescription>
            Sale en el menú del sitio y en Google.
          </DialogDescription>
        </DialogHeader>
        <FormProvider {...form}>
          <form
            id={formId}
            noValidate
            onSubmit={form.handleSubmit(action.executeAsync, () =>
              form.trigger(undefined, { shouldFocus: true }),
            )}
          >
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
            {action.isPending ? <Spinner data-icon="inline-start" /> : null}
            Crear
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
