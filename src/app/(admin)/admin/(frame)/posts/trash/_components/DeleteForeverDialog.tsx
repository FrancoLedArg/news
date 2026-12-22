"use client";

import { useLayoutEffect, useState, type ReactNode } from "react";

import { deletePostsForever } from "@/actions/posts/deletePostsForever";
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
import { Spinner } from "@/components/ui/spinner";

import { useTrashAction } from "../_hooks/useTrashAction";

export function DeleteForeverDialog({
  ids,
  title,
  description,
  confirmLabel,
  children,
}: {
  ids: number[];
  title: (count: number) => string;
  description: (count: number) => string;
  confirmLabel: string;
  children: ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);
  // What was asked about is what is deleted, and the box keeps saying it while it closes.
  const [asked, setAsked] = useState(ids);
  const { run, isPending } = useTrashAction(deletePostsForever, (count) =>
    count === 1
      ? "1 nota eliminada para siempre"
      : `${count} notas eliminadas para siempre`,
  );

  // Next hides a page instead of unmounting it, so without this Back and Forward bring the question back.
  useLayoutEffect(() => () => setIsOpen(false), []);

  async function deleteForever() {
    try {
      await run(asked);
    } finally {
      setIsOpen(false);
    }
  }

  return (
    <AlertDialog
      open={isOpen}
      onOpenChange={(open) => {
        if (isPending) return;
        if (open) setAsked(ids);
        setIsOpen(open);
      }}
    >
      <AlertDialogTrigger
        disabled={ids.length === 0}
        render={<Button variant="destructive" focusableWhenDisabled />}
      >
        {children}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title(asked.length)}</AlertDialogTitle>
          <AlertDialogDescription>
            {description(asked.length)}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            focusableWhenDisabled
            disabled={isPending}
            onClick={deleteForever}
          >
            {isPending ? <Spinner data-icon="inline-start" /> : null}
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
