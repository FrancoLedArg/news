import { randomUUID } from "node:crypto";
import { mkdir, utimes, writeFile } from "node:fs/promises";
import path from "node:path";

import { db } from "@/lib/db";
import { images } from "@/lib/db/schema";
import { sharp } from "@/lib/sharp";
import { mediaDir } from "@/utils/mediaDir";

type Size = { width: number; height: number };

export function photo({
  width = 1200,
  height = 675,
  background = "#7f9c96",
}: Partial<Size> & { background?: string } = {}) {
  return sharp({ create: { width, height, channels: 3, background } });
}

// Redder to the right and greener to the bottom, so a pixel's colour says where in the photo it was.
export function mappedPhoto({ width, height }: Size) {
  const pixels = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 3;
      pixels[at] = (x / width) * 255;
      pixels[at + 1] = (y / height) * 255;
    }
  }
  return sharp(pixels, { raw: { width, height, channels: 3 } });
}

// A mapped photo as a phone held upright saves it: on its side, with a note to turn it.
export async function sidewaysPhoto(
  size: Size,
  format: "jpeg" | "webp" = "jpeg",
) {
  const upright = await mappedPhoto(size).png().toBuffer();
  return sharp(upright)
    .rotate(-90)
    .withMetadata({ orientation: 6 })
    .toFormat(format, { quality: 98 })
    .toBuffer();
}

// Where in a mapped photo the middle of this part of it was, in shares of its width and height.
export async function middleOf(picture: Buffer) {
  const { data, info } = await sharp(picture)
    .raw()
    .toBuffer({ resolveWithObject: true });
  const at =
    (Math.floor(info.height / 2) * info.width + Math.floor(info.width / 2)) *
    info.channels;
  return { x: data[at]! / 255, y: data[at + 1]! / 255 };
}

// A photo as the upload leaves it: its file in the media folder and its row.
export async function saveImage({
  alt = "Una foto",
  createdAt = new Date(),
  ...size
}: { alt?: string; createdAt?: Date } & Parameters<typeof photo>[0] = {}) {
  const { data, info } = await photo(size)
    .webp()
    .toBuffer({ resolveWithObject: true });
  const filename = `${randomUUID()}.webp`;
  await mkdir(mediaDir, { recursive: true });
  const file = path.join(mediaDir, filename);
  await writeFile(file, data);
  await utimes(file, createdAt, createdAt);
  const [saved] = await db
    .insert(images)
    .values({
      filename,
      alt,
      width: info.width,
      height: info.height,
      createdAt,
    })
    .returning({ id: images.id, filename: images.filename, alt: images.alt });
  return saved!;
}
