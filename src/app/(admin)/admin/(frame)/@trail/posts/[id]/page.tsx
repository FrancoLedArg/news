import { getPostOverview } from "@/data/posts";
import { idSchema } from "@/lib/validation/id";

import { FrameTrail } from "../../../_components/FrameTrail";

export default async function PostTrail({
  params,
}: PageProps<"/admin/posts/[id]">) {
  // The page beside it answers an unknown post, or another writer's, with the 404.
  const { data: id } = idSchema.safeParse((await params).id);
  if (!id) return null;

  const post = await getPostOverview(id);
  if (!post) return null;

  return (
    <FrameTrail
      steps={[
        { label: "Notas", href: "/posts" },
        { label: post.title || "Sin título" },
      ]}
    />
  );
}
