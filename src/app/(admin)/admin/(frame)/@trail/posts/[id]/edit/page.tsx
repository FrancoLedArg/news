import { getPost } from "@/data/posts";
import { postIdSchema } from "@/lib/validation/posts";

import { FrameTrail } from "../../../../_components/FrameTrail";

export default async function EditPostTrail({
  params,
}: PageProps<"/admin/posts/[id]/edit">) {
  // The page beside it answers an unknown post, or another writer's, with the 404.
  const { data: id } = postIdSchema.safeParse((await params).id);
  if (!id) return null;

  const post = await getPost(id);
  if (!post) return null;

  return (
    <FrameTrail
      steps={
        post.state === "draft"
          ? [
              { label: "Notas", href: "/posts" },
              { label: post.title || "Nueva nota" },
            ]
          : [
              { label: "Notas", href: "/posts" },
              { label: post.title || "Sin título", href: `/posts/${id}` },
              { label: "Editar" },
            ]
      }
    />
  );
}
