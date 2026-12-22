import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { db } from "@/lib/db";
import { images } from "@/lib/db/schema";
import { sharp } from "@/lib/sharp";
import { mediaDir } from "@/utils/mediaDir";

export function photo({
  width = 1200,
  height = 675,
  background = "#7f9c96",
}: { width?: number; height?: number; background?: string } = {}) {
  return sharp({ create: { width, height, channels: 3, background } });
}

// A photo as the upload leaves it: its file in the media folder and its row.
export async function saveImage({
  alt = "Una foto",
  ...size
}: { alt?: string } & Parameters<typeof photo>[0] = {}) {
  const { data, info } = await photo(size)
    .webp()
    .toBuffer({ resolveWithObject: true });
  const filename = `${randomUUID()}.webp`;
  await mkdir(mediaDir, { recursive: true });
  await writeFile(path.join(mediaDir, filename), data);
  const [saved] = await db
    .insert(images)
    .values({ filename, alt, width: info.width, height: info.height })
    .returning({ id: images.id, filename: images.filename, alt: images.alt });
  return saved!;
}
