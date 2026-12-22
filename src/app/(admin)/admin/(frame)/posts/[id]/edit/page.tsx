import { notFound } from "next/navigation";

import { getCategoryOptions } from "@/data/categories";
import { getPost } from "@/data/posts";
import { requireAuth } from "@/lib/auth/requireAuth";
import { postIdSchema } from "@/lib/validation/posts";

import { PostState } from "../../_components/PostState";

import { PostForm } from "./_components/PostForm";

export default async function EditPostPage({
  params,
}: PageProps<"/admin/posts/[id]/edit">) {
  const session = await requireAuth();

  const { data: id } = postIdSchema.safeParse((await params).id);
  if (!id) notFound();

  const [post, categoryOptions] = await Promise.all([
    getPost(id),
    getCategoryOptions(),
  ]);
  if (!post) notFound();
  const { state, ...values } = post;

  return (
    <div className="flex flex-1 flex-col">
      <div className="sticky top-12 z-20 flex h-14 items-center gap-3 bg-background px-4 type-body-sm text-muted-foreground sm:px-8">
        <PostState state={state} />
      </div>
      <PostForm
        key={id}
        id={id}
        staffId={Number(session.user.id)}
        values={values}
        categoryOptions={categoryOptions}
        canCreateCategory={session.user.role === "admin"}
      />
    </div>
  );
}
