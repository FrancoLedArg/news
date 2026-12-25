import { readFile } from "node:fs/promises";
import path from "node:path";

import { imageSchema } from "@/lib/validation/images";
import { mediaDir } from "@/utils/mediaDir";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/media/[file]">,
) {
  const { file } = await params;
  if (!imageSchema.shape.filename.safeParse(file).success) {
    return new Response(null, { status: 404 });
  }

  try {
    return new Response(await readFile(path.join(mediaDir, file)), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return new Response(null, { status: 404 });
    }
    throw error;
  }
}
