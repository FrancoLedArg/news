import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { images } from "@/lib/db/schema";
import { sharp } from "@/lib/sharp";
import { maxImageBytes, uploadSchema } from "@/lib/validation/images";
import { mediaDir } from "@/utils/mediaDir";

// Not a server action: Next takes only small files in those. The body is the file; its description and its crop box come in the address.
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const authContext = await auth.$context;
  if (!origin || !authContext.isTrustedOrigin(origin)) {
    return new Response(null, { status: 403 });
  }

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return new Response(null, { status: 401 });

  const { data: values } = uploadSchema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  if (!values || !request.body) return new Response(null, { status: 400 });

  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for await (const chunk of request.body) {
      size += chunk.byteLength;
      if (size > maxImageBytes) return new Response(null, { status: 413 });
      chunks.push(chunk);
    }
  } catch {
    // The window was closed, or the connection lost, before the whole photo came.
    return new Response(null, { status: 400 });
  }

  let photo;
  try {
    const upright = sharp(Buffer.concat(chunks)).autoOrient();
    if ("width" in values) {
      const { left, top, width, height } = values;
      const {
        autoOrient: whole,
        format,
        orientation = 1,
      } = await upright.metadata();
      // Some browsers show a WebP as it is stored and others turn it, so nobody knows what was in the frame.
      if (format === "webp" && orientation > 1) {
        return new Response(null, { status: 415 });
      }
      if (left + width > whole.width || top + height > whole.height) {
        return new Response(null, { status: 400 });
      }
      upright.extract({ left, top, width, height });
    }
    photo = await upright
      .resize({ width: 1200, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer({ resolveWithObject: true });
  } catch (error) {
    // Not always the file's fault, and sharp's errors don't say which.
    console.error("Photo not processed:", error);
    return new Response(null, { status: 422 });
  }

  const filename = `${crypto.randomUUID()}.webp`;
  const file = path.join(mediaDir, filename);
  await mkdir(mediaDir, { recursive: true });
  try {
    await writeFile(file, photo.data);
    const { width, height } = photo.info;
    const [saved] = await db
      .insert(images)
      .values({ filename, alt: values.alt, width, height })
      .returning({ id: images.id, filename: images.filename, alt: images.alt });
    return Response.json(saved, { status: 201 });
  } catch (error) {
    // A full disk can leave half a file, and a failed insert a whole one.
    await rm(file, { force: true });
    throw error;
  }
}
