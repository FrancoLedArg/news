import Link from "next/link";

import { cn } from "@/lib/utils";

// The link covers its whole row: a draft opens where it is written, a published post its summary.
export function PostLink({
  post,
  className,
}: {
  post: { id: number; title: string; state: "draft" | "published" | "changes" };
  className?: string;
}) {
  return (
    <Link
      href={
        post.state === "draft" ? `/posts/${post.id}/edit` : `/posts/${post.id}`
      }
      className={cn(
        "type-label after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-foreground",
        className,
      )}
    >
      {post.title || <span className="text-muted-foreground">Sin título</span>}
    </Link>
  );
}
