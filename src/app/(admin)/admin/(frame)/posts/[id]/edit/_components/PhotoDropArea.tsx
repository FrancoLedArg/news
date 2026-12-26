import { ImageUpload01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useId } from "react";

import { Button } from "@/components/ui/button";

export function PhotoDropArea({
  isReading,
  onDrop,
  onChoose,
}: {
  isReading: boolean;
  onDrop: (file: File) => void;
  onChoose: () => void;
}) {
  const formatsId = useId();
  return (
    <div
      className="flex aspect-video flex-col items-center justify-center gap-3 rounded-md border border-dashed border-foreground/20 bg-card"
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDrop={(event) => {
        const [file] = event.dataTransfer.files;
        if (!file) return;
        event.preventDefault();
        if (!isReading) onDrop(file);
      }}
    >
      <HugeiconsIcon
        icon={ImageUpload01Icon}
        strokeWidth={1.5}
        aria-hidden
        className="size-8 text-muted-foreground"
      />
      <p className="type-label">Arrastre una foto aquí</p>
      <Button
        variant="outline"
        focusableWhenDisabled
        disabled={isReading}
        aria-describedby={formatsId}
        onClick={onChoose}
      >
        Elegir archivo
      </Button>
      <p id={formatsId} className="type-body-sm text-muted-foreground">
        JPG, PNG o WebP · hasta 15 MB
      </p>
    </div>
  );
}
