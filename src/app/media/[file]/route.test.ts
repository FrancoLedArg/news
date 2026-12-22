import { beforeAll, expect, it } from "vitest";

import { sharp } from "@/lib/sharp";

import { saveImage } from "../../../../tests/helpers/images";

import { GET } from "./route";

function read(file: string) {
  return GET(new Request("http://localhost:3000/media/x"), {
    params: Promise.resolve({ file }),
  });
}

let saved: { filename: string };

beforeAll(async () => {
  saved = await saveImage({ width: 40, height: 20 });
});

it("sends a photo that browsers may keep forever", async () => {
  const response = await read(saved.filename);

  expect(response.status).toBe(200);
  expect(Object.fromEntries(response.headers)).toEqual({
    "cache-control": "public, max-age=31536000, immutable",
    "content-type": "image/webp",
    "x-content-type-options": "nosniff",
  });
  const file = Buffer.from(await response.arrayBuffer());
  expect(await sharp(file).metadata()).toMatchObject({ width: 40 });
});

it("answers 404 for a photo that isn't there", async () => {
  const response = await read("00000000-0000-4000-8000-000000000000.webp");

  expect(response.status).toBe(404);
  expect(response.headers.has("cache-control")).toBe(false);
});

// Next hands the name already decoded, so "..%2f" arrives as "../".
it.each([
  "../../package.json",
  "..",
  ".",
  "",
  "photo.webp",
  "00000000-0000-4000-8000-000000000000.webp/../../../package.json",
])("answers 404 for %j, which no upload makes", async (file) => {
  expect((await read(file)).status).toBe(404);
});
