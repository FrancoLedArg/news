import Link from "next/link";

import { cn } from "@/lib/utils";

// The link covers its whole row.
export function PostLink({
  post,
  className,
}: {
  post: { id: number; title: string };
  className?: string;
}) {
  return (
    <Link
      href={`/posts/${post.id}/edit`}
      className={cn(
        "type-label after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-foreground",
        className,
      )}
    >
      {post.title || <span className="text-muted-foreground">Sin título</span>}
    </Link>
  );
}
