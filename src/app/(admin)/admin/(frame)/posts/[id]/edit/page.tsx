import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getCategoryOptions } from "@/data/categories";
import { getPost } from "@/data/posts";
import { requireAuth } from "@/lib/auth/requireAuth";
import { idSchema } from "@/lib/validation/id";

import { PostForm } from "./_components/PostForm";

export async function generateMetadata({
  params,
}: PageProps<"/admin/posts/[id]/edit">): Promise<Metadata> {
  const { data: id } = idSchema.safeParse((await params).id);
  const post = id ? await getPost(id) : undefined;
  if (!post) return {};
  const untitled = post.state === "draft" ? "Nueva nota" : "Sin título";
  return { title: post.title || untitled };
}

export default async function EditPostPage({
  params,
}: PageProps<"/admin/posts/[id]/edit">) {
  const { user } = await requireAuth();

  const { data: id } = idSchema.safeParse((await params).id);
  if (!id) notFound();

  const [post, categoryOptions] = await Promise.all([
    getPost(id),
    getCategoryOptions(),
  ]);
  if (!post) notFound();
  const { state, siteUrl, ...values } = post;

  return (
    <>
      <h1 className="sr-only">Editar nota</h1>
      <PostForm
        // Nobody finds here what someone else wrote on this browser and never got saved.
        key={`${id}-${user.id}`}
        id={id}
        staffId={Number(user.id)}
        state={state}
        siteUrl={siteUrl}
        values={values}
        categoryOptions={categoryOptions}
        isAdmin={user.role === "admin"}
      />
    </>
  );
}
