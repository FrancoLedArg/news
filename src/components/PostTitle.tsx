export function PostTitle({ title }: { title: string }) {
  return title || <span className="text-muted-foreground">Sin título</span>;
}
