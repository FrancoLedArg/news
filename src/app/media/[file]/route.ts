import { readFile } from "node:fs/promises";
import path from "node:path";

import { mediaDir } from "@/utils/mediaDir";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/media/[file]">,
) {
  const { file } = await params;
  // Only the names the upload makes, so no address leads out of the folder.
  if (!/^[\da-f-]{36}\.webp$/.test(file)) {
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
