import "server-only";

import type { db } from "@/lib/db";
import type { PostBody } from "@/lib/validation/postBody";

// A stored text as the form holds it, with its photos whole. Only for who may already read that text.
export async function withPhotos(
  { query }: Pick<typeof db, "query">,
  { root }: PostBody,
) {
  const ids = root.children.flatMap((block) =>
    block.type === "photo" && block.imageId ? block.imageId : [],
  );
  const photos =
    ids.length > 0
      ? await query.images.findMany({
          columns: { id: true, filename: true, alt: true },
          where: { id: { in: [...new Set(ids)] } },
        })
      : [];
  const byId = new Map(photos.map((photo) => [photo.id, photo]));

  return {
    root: {
      ...root,
      children: root.children.map((block) => {
        if (block.type !== "photo") return block;
        const { imageId, ...card } = block;
        return { ...card, image: (imageId && byId.get(imageId)) || null };
      }),
    },
  };
}
