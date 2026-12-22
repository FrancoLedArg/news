"use client";

import { Delete02Icon, RestoreBinIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { restorePosts } from "@/actions/posts/restorePosts";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

import { CategoryNames } from "../../_components/CategoryNames";
import { PostCover } from "../../_components/PostCover";

import { useTrashAction } from "../_hooks/useTrashAction";

import { DeleteForeverDialog } from "./DeleteForeverDialog";

type Row = {
  id: number;
  title: string;
  cover: { filename: string } | null;
  categories: { name: string }[];
  author: string;
  trashed: string;
};

// The checkbox covers its whole row.
const rowCheckbox =
  "static after:inset-0 focus-visible:ring-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-foreground";

export function TrashTable({
  rows,
  isAdmin,
}: {
  rows: Row[];
  isAdmin: boolean;
}) {
  const [marked, setMarked] = useState<ReadonlySet<number>>(new Set());
  const { run, isPending } = useTrashAction(restorePosts, (count) =>
    count === 1
      ? "Nota restaurada como borrador"
      : `${count} notas restauradas como borradores`,
  );
  // Only what is still here: a marked post may have left the Papelera from another tab.
  const selected = rows.filter((row) => marked.has(row.id)).map(({ id }) => id);
  const isAll = selected.length === rows.length;
  const isNone = selected.length === 0;

  const isOpen = useRef(false);
  useEffect(() => {
    isOpen.current = true;
  }, []);

  // Next hides a page instead of unmounting it, and marks for a permanent delete must not wait there.
  useLayoutEffect(() => () => setMarked(new Set()), []);

  // The bar goes with the last posts, and the focus with it. A page that opens empty has lost none.
  function focusIfLost(title: HTMLElement | null) {
    if (isOpen.current && document.activeElement === document.body) {
      title?.focus();
    }
  }

  function mark(id: number, isMarked: boolean) {
    setMarked((current) => {
      const next = new Set(current);
      if (isMarked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function restore() {
    if (!(await run(selected))) return;
    const restored = new Set(selected);
    setMarked(
      (current) => new Set([...current].filter((id) => !restored.has(id))),
    );
  }

  if (rows.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyTitle ref={focusIfLost} tabIndex={-1} className="outline-none">
            La papelera está vacía.
          </EmptyTitle>
          <EmptyDescription>
            Las notas eliminadas esperan aquí hasta que alguien las restaure o
            las elimine para siempre.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div
        role="group"
        aria-label="Notas seleccionadas"
        className="flex items-center gap-2"
      >
        <p
          aria-live="polite"
          className={cn(
            "h-8 min-w-0 flex-1 truncate rounded-md border bg-card px-3 type-label leading-7.5 shadow-control",
            isNone && "text-muted-foreground",
          )}
        >
          {isNone
            ? "Seleccione notas para restaurarlas o eliminarlas para siempre"
            : selected.length === 1
              ? "1 seleccionada"
              : `${selected.length} seleccionadas`}
        </p>
        <Button
          variant="outline"
          focusableWhenDisabled
          disabled={isNone || isPending}
          onClick={restore}
        >
          {isPending ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <HugeiconsIcon
              icon={RestoreBinIcon}
              strokeWidth={2}
              data-icon="inline-start"
              aria-hidden
            />
          )}
          <span className="max-sm:sr-only">Restaurar</span>
        </Button>
        <DeleteForeverDialog
          ids={selected}
          title={(count) =>
            count === 1
              ? "¿Eliminar 1 nota para siempre?"
              : `¿Eliminar ${count} notas para siempre?`
          }
          description={() => "No se puede deshacer."}
          confirmLabel="Eliminar para siempre"
        >
          <HugeiconsIcon
            icon={Delete02Icon}
            strokeWidth={2}
            data-icon="inline-start"
            aria-hidden
          />
          <span className="max-sm:sr-only">Eliminar para siempre</span>
        </DeleteForeverDialog>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border">
        <div className="min-h-0 flex-1 scroll-pt-8 overflow-auto [&_[data-slot=table-container]]:overflow-visible">
          <Table className="table-fixed max-md:hidden">
            <TableHeader className="sticky top-0 z-10 bg-background">
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-12">
                  <Checkbox
                    aria-label="Seleccionar todas"
                    checked={isAll}
                    indeterminate={!isAll && !isNone}
                    onCheckedChange={(checked) =>
                      setMarked(
                        new Set(checked ? rows.map(({ id }) => id) : []),
                      )
                    }
                  />
                </TableHead>
                <TableHead className="w-24">Foto</TableHead>
                <TableHead>Título</TableHead>
                {isAdmin ? (
                  <TableHead className="w-44 max-lg:hidden">Autor</TableHead>
                ) : null}
                <TableHead className="w-36">Eliminada</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={marked.has(row.id) ? "selected" : undefined}
                  className="relative h-16"
                >
                  <TableCell>
                    <Checkbox
                      aria-label={`Seleccionar ${row.title || "Sin título"}`}
                      checked={marked.has(row.id)}
                      onCheckedChange={(checked) => mark(row.id, checked)}
                      className={rowCheckbox}
                    />
                  </TableCell>
                  <TableCell>
                    <PostCover cover={row.cover} />
                  </TableCell>
                  <TableCell>
                    <PostTitle title={row.title} className="block truncate" />
                    <CategoryNames categories={row.categories} />
                  </TableCell>
                  {isAdmin ? (
                    <TableCell className="truncate text-foreground-soft max-lg:hidden">
                      {row.author}
                    </TableCell>
                  ) : null}
                  <TableCell className="text-muted-foreground">
                    {row.trashed}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <ul className="divide-y divide-rule md:hidden">
            {rows.map((row) => (
              <li
                key={row.id}
                className={cn(
                  "relative flex items-start gap-3 px-4 py-3",
                  marked.has(row.id) && "bg-selected",
                )}
              >
                <Checkbox
                  aria-label={`Seleccionar ${row.title || "Sin título"}`}
                  checked={marked.has(row.id)}
                  onCheckedChange={(checked) => mark(row.id, checked)}
                  className={cn("mt-1", rowCheckbox)}
                />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <PostTitle title={row.title} className="line-clamp-2" />
                  <span className="type-body-sm text-muted-foreground">
                    {isAdmin ? `${row.author.split(" ")[0]} · ` : null}
                    Eliminada {row.trashed.toLowerCase()}
                  </span>
                </div>
                <PostCover cover={row.cover} />
              </li>
            ))}
          </ul>
        </div>
        <p className="flex min-h-11 items-center border-t bg-muted px-4 type-body-sm text-muted-foreground">
          {rows.length === 1 ? "1 nota" : `${rows.length} notas`}
        </p>
      </div>
    </div>
  );
}

function PostTitle({ title, className }: { title: string; className: string }) {
  return (
    <span className={cn("type-label", className)}>
      {title || <span className="text-muted-foreground">Sin título</span>}
    </span>
  );
}
