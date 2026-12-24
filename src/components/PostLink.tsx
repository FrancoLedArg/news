import Link from "next/link";

import { cn } from "@/lib/utils";

import type { State } from "./PostState";
import { PostTitle } from "./PostTitle";

// The link covers its whole row. A draft opens where it is written, a published post on its own page.
export function PostLink({
  post,
  className,
}: {
  post: { id: number; title: string; state: State };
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
      <PostTitle title={post.title} />
    </Link>
  );
}
