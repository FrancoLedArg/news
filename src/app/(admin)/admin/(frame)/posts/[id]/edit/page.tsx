import { notFound } from "next/navigation";

import { getCategoryOptions } from "@/data/categories";
import { getPost } from "@/data/posts";
import { requireAuth } from "@/lib/auth/requireAuth";
import { idSchema } from "@/lib/validation/id";

import { PostForm } from "./_components/PostForm";

export default async function EditPostPage({
  params,
}: PageProps<"/admin/posts/[id]/edit">) {
  const session = await requireAuth();

  const { data: id } = idSchema.safeParse((await params).id);
  if (!id) notFound();

  const [post, categoryOptions] = await Promise.all([
    getPost(id),
    getCategoryOptions(),
  ]);
  if (!post) notFound();
  const { state, siteUrl, ...values } = post;

  return (
    <PostForm
      key={id}
      id={id}
      staffId={Number(session.user.id)}
      state={state}
      siteUrl={siteUrl}
      values={values}
      categoryOptions={categoryOptions}
      isAdmin={session.user.role === "admin"}
    />
  );
}
