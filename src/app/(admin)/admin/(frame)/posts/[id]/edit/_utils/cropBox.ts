import type { PhotoValues, Size } from "@/lib/validation/images";

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

// The part of a photo inside the frame, in the photo's pixels. It never leaves the photo.
export function cropBox(
  photo: Size,
  shape: Size,
  { zoom, x, y }: PhotoValues["view"],
) {
  const width =
    Math.min(photo.width, (photo.height * shape.width) / shape.height) / zoom;
  const height = (width * shape.height) / shape.width;
  return {
    left: clamp(x * photo.width - width / 2, 0, photo.width - width),
    top: clamp(y * photo.height - height / 2, 0, photo.height - height),
    width,
    height,
  };
}

// The same part in whole pixels, as it is cut.
export function cropPixels(
  photo: Size,
  shape: Size,
  view: PhotoValues["view"],
) {
  const box = cropBox(photo, shape, view);
  const width = Math.max(1, Math.floor(box.width));
  const height = Math.max(1, Math.round((width * shape.height) / shape.width));
  return {
    left: Math.min(Math.round(box.left), photo.width - width),
    top: Math.min(Math.round(box.top), photo.height - height),
    width,
    height,
  };
}

export type CropPixels = ReturnType<typeof cropPixels>;
