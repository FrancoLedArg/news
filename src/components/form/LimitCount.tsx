import { cn } from "@/lib/utils";

export function LimitCount({
  id,
  count,
  limit,
}: {
  id: string;
  count: number;
  limit: number;
}) {
  return (
    <span
      id={id}
      className={cn(
        "type-body-sm text-muted-foreground tabular-nums",
        count > limit && "text-destructive",
      )}
    >
      {count} / {limit}
    </span>
  );
}
