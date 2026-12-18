"use client";

import { Delete02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useLayoutEffect, useState, useTransition } from "react";

import { deleteCategory } from "@/actions/categories/deleteCategory";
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
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";

export function DeleteCategoryCard({ id, name }: { id: number; name: string }) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isLeaving, startLeaving] = useTransition();
  const { execute, isPending } = useAction(deleteCategory.bind(null, id), {
    onSuccess: () => {
      toast.add({ type: "success", title: "Categoría eliminada" });
      startLeaving(() => router.push("/categories"));
    },
    onError: ({ error }) => {
      setIsOpen(false);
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
  });

  // Next hides a page instead of unmounting it, so without this Back and Forward bring the question back.
  useLayoutEffect(() => () => setIsOpen(false), []);

  const isWaiting = isPending || isLeaving;

  return (
    <Card className="ring-destructive-edge/40">
      <CardHeader>
        <CardTitle>Eliminar categoría</CardTitle>
        <CardDescription>
          Deja de verse en el menú y sus direcciones dejan de funcionar. No se
          puede deshacer.
        </CardDescription>
      </CardHeader>
      <CardFooter className="justify-end">
        <AlertDialog
          open={isOpen}
          onOpenChange={(open) => {
            if (!isWaiting) setIsOpen(open);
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
              <AlertDialogDescription>
                Deja de verse en el menú.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isWaiting}>
                Cancelar
              </AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={isWaiting}
                onClick={() => execute()}
              >
                {isWaiting ? (
                  <Spinner data-icon="inline-start" aria-label="Espere" />
                ) : null}
                Eliminar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardFooter>
    </Card>
  );
}
