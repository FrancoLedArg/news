import { PencilEdit02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { buttonVariants } from "@/components/ui/button";
import { getPostOverview } from "@/data/posts";
import { requireAuth } from "@/lib/auth/requireAuth";
import { postIdSchema } from "@/lib/validation/posts";

import { OverviewMenu } from "./_components/OverviewMenu";
import { PostFacts } from "./_components/PostFacts";
import { PostPerformance } from "./_components/PostPerformance";

export default async function PostPage({
  params,
}: PageProps<"/admin/posts/[id]">) {
  const session = await requireAuth();

  const { data: id } = postIdSchema.safeParse((await params).id);
  if (!id) notFound();

  const post = await getPostOverview(id);
  if (!post) notFound();
  if (post.state === "draft") redirect(`/posts/${id}/edit`);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 p-4 sm:p-8 sm:pt-4">
      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
          <h1 className="min-w-0 flex-1 basis-80 type-title text-balance wrap-break-word">
            {post.title || (
              <span className="text-muted-foreground">Sin título</span>
            )}
          </h1>
          <div className="flex items-center gap-2">
            <OverviewMenu
              id={id}
              siteUrl={post.siteUrl}
              isAdmin={session.user.role === "admin"}
            />
            <Link href={`/posts/${id}/edit`} className={buttonVariants()}>
              <HugeiconsIcon
                icon={PencilEdit02Icon}
                strokeWidth={2}
                data-icon="inline-start"
                aria-hidden
              />
              Editar nota
            </Link>
          </div>
        </div>
        <PostFacts post={post} />
      </header>
      <PostPerformance />
    </div>
  );
}
