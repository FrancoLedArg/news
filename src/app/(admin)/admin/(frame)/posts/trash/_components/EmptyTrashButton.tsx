"use client";

import { DeleteForeverDialog } from "./DeleteForeverDialog";

export function EmptyTrashButton({ ids }: { ids: number[] }) {
  return (
    <DeleteForeverDialog
      ids={ids}
      title={() => "¿Vaciar la papelera?"}
      description={(count) =>
        count === 1
          ? "Se elimina para siempre la nota de la papelera. No se puede deshacer."
          : `Se eliminan para siempre las ${count} notas de la papelera. No se puede deshacer.`
      }
      confirmLabel="Vaciar la papelera"
    >
      Vaciar la papelera
    </DeleteForeverDialog>
  );
}
