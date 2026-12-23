import { describe, expect, it } from "vitest";

import { postPhotoShape, uploadSchema } from "@/lib/validation/images";

import { cropPixels } from "./cropBox";

describe("cropPixels", () => {
  it.each([
    ["a single pixel", [1, 1], [1, 0.5, 0.5], [0, 0, 1, 1]],
    ["a single pixel, enlarged", [1, 1], [3, 0.5, 0.5], [0, 0, 1, 1]],
    ["a very wide photo", [10000, 10], [1, 0.5, 0.5], [4991, 0, 17, 10]],
    ["a very tall photo", [10, 10000], [1, 0.5, 0.5], [0, 4997, 10, 6]],
    [
      "a photo in the exact shape",
      [1920, 1080],
      [1, 0.5, 0.5],
      [0, 0, 1920, 1080],
    ],
    ["its middle, enlarged", [1920, 1080], [3, 0.5, 0.5], [640, 360, 640, 360]],
    [
      "its far corner, enlarged",
      [1920, 1080],
      [3, 1, 1],
      [1280, 720, 640, 360],
    ],
    ["a photo in another shape", [1000, 500], [1, 0.5, 0.5], [56, 0, 888, 500]],
  ] as const)(
    "gives the upload a box it takes: %s",
    (_what, [width, height], [zoom, x, y], [left, top, wide, high]) => {
      const crop = cropPixels({ width, height }, postPhotoShape, {
        zoom,
        x,
        y,
      });

      expect(crop).toEqual({ left, top, width: wide, height: high });
      expect(crop.left + crop.width).toBeLessThanOrEqual(width);
      expect(crop.top + crop.height).toBeLessThanOrEqual(height);
      const sent = Object.fromEntries(
        Object.entries(crop).map(([name, pixels]) => [name, String(pixels)]),
      );
      expect(uploadSchema.parse({ alt: "La plaza", ...sent })).toMatchObject(
        crop,
      );
    },
  );
});
