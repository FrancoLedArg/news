import { cn } from "@/lib/utils";

const labels = {
  draft: "Borrador",
  published: "Publicada",
  changes: "Con cambios",
};

export type State = keyof typeof labels;

export function PostState({ state }: { state: State }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span
        aria-hidden
        className={cn(
          "size-2 rounded-full",
          state === "draft" && "border border-foreground/50",
          state === "published" && "bg-foreground",
          state === "changes" &&
            "bg-[linear-gradient(90deg,var(--foreground)_50%,transparent_50%)] ring-1 ring-foreground",
        )}
      />
      {labels[state]}
    </span>
  );
}
