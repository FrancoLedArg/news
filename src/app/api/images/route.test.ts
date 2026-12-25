import { existsSync } from "node:fs";
import { readdir, readFile, rm } from "node:fs/promises";
import path from "node:path";

import { sql } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import { images } from "@/lib/db/schema";
import { sharp } from "@/lib/sharp";
import { mediaDir } from "@/utils/mediaDir";

import {
  mappedPhoto,
  middleOf,
  photo,
  sidewaysPhoto,
} from "../../../../tests/helpers/images";
import {
  headers,
  logInToRequest,
  logOutOfRequest,
} from "../../../../tests/helpers/nextRequest";

import { POST } from "./route";

vi.mock("next/headers", () => import("../../../../tests/helpers/nextRequest"));

const maxBytes = 15 * 1024 * 1024;

async function upload(
  body: BodyInit | null,
  {
    query = { alt: "Una cuadrilla trabaja en la zanja." },
    origin = "http://admin.localhost:3000",
  }: { query?: Record<string, string>; origin?: string | null } = {},
) {
  const sent = new Headers(await headers());
  if (origin) sent.set("origin", origin);
  const request = new Request(
    `http://admin.localhost:3000/api/images?${new URLSearchParams(query)}`,
    { method: "POST", headers: sent, body, duplex: "half" } as RequestInit,
  );
  return POST(request);
}

async function savedFiles() {
  return existsSync(mediaDir) ? readdir(mediaDir) : [];
}

async function expectNothingSaved() {
  expect(await db.$count(images)).toBe(0);
  expect(await savedFiles()).toEqual([]);
}

beforeEach(async () => {
  await db.delete(images);
  await db.delete(user);
  await rm(mediaDir, { recursive: true, force: true });
  await logInToRequest("invitado@botica.test", "guest");
});

describe("POST /api/images", () => {
  it("keeps one WebP of at most 1200 pixels wide under a new name, with its row", async () => {
    const file = await photo({ width: 3000, height: 2000 }).jpeg().toBuffer();

    const response = await upload(file, {
      query: { alt: "  Una cuadrilla en la zanja. " },
    });

    expect(response.status).toBe(201);
    const [saved] = await db.query.images.findMany();
    expect(saved).toMatchObject({
      filename: expect.stringMatching(/^[\da-f-]{36}\.webp$/),
      alt: "Una cuadrilla en la zanja.",
      width: 1200,
      height: 800,
    });
    expect(await response.json()).toEqual({
      id: saved!.id,
      filename: saved!.filename,
      alt: saved!.alt,
    });
    expect(await savedFiles()).toEqual([saved!.filename]);
    const stored = await readFile(path.join(mediaDir, saved!.filename));
    expect(await sharp(stored).metadata()).toMatchObject({
      format: "webp",
      width: 1200,
      height: 800,
    });
  });

  it.each(["png", "webp"] as const)(
    "takes a %s, and never makes it bigger",
    async (format) => {
      const file = await photo({ width: 300, height: 200 })
        .toFormat(format)
        .toBuffer();

      expect((await upload(file)).status).toBe(201);

      expect(await db.query.images.findMany()).toMatchObject([
        { width: 300, height: 200 },
      ]);
    },
  );

  it("turns a photo stored sideways upright, and drops its camera data", async () => {
    const file = await photo({ width: 400, height: 200 })
      .jpeg()
      .withExif({ IFD3: { GPSLatitudeRef: "S" } })
      .withMetadata({ orientation: 6 })
      .toBuffer();
    expect(await sharp(file).metadata()).toMatchObject({
      orientation: 6,
      exif: expect.anything(),
    });

    await upload(file);

    const [saved] = await db.query.images.findMany();
    expect(saved).toMatchObject({ width: 200, height: 400 });
    const stored = await sharp(
      await readFile(path.join(mediaDir, saved!.filename)),
    ).metadata();
    expect(stored).toMatchObject({ width: 200, height: 400 });
    expect(stored.exif).toBeUndefined();
    expect(stored.orientation).toBeUndefined();
  });

  function crop(left: number, top: number, width: number, height: number) {
    const box = { left, top, width, height };
    return {
      alt: "La zanja",
      ...Object.fromEntries(
        Object.entries(box).map(([side, pixels]) => [side, String(pixels)]),
      ),
    };
  }

  it.each([
    [
      "a photo",
      () => mappedPhoto({ width: 1500, height: 3000 }).png().toBuffer(),
    ],
    [
      "a photo stored sideways",
      () => sidewaysPhoto({ width: 1500, height: 3000 }),
    ],
  ])("cuts %s to the part staff chose", async (_what, make) => {
    const file = await make();

    const response = await upload(file, { query: crop(300, 2100, 960, 540) });

    expect(response.status).toBe(201);
    const [saved] = await db.query.images.findMany();
    expect(saved).toMatchObject({ width: 960, height: 540 });
    const middle = await middleOf(
      await readFile(path.join(mediaDir, saved!.filename)),
    );
    expect(middle.x).toBeCloseTo(780 / 1500, 1);
    expect(middle.y).toBeCloseTo(2370 / 3000, 1);
  });

  it("makes a big crop 1200 pixels wide, in the shape of its space", async () => {
    const file = await sidewaysPhoto({ width: 1500, height: 2000 });

    await upload(file, { query: crop(0, 1156, 1500, 844) });

    expect(await db.query.images.findMany()).toMatchObject([
      { width: 1200, height: 675 },
    ]);
  });

  it.each([
    ["past its right side", crop(321, 0, 480, 270)],
    ["past its bottom", crop(0, 931, 480, 270)],
    ["wider than it", crop(0, 0, 960, 540)],
  ])("refuses a crop box %s, and saves nothing", async (_where, query) => {
    const file = await sidewaysPhoto({ width: 800, height: 1200 });

    expect((await upload(file, { query })).status).toBe(400);
    await expectNothingSaved();

    // One pixel less, and it is inside.
    const inside = crop(320, 930, 480, 270);
    expect((await upload(file, { query: inside })).status).toBe(201);
  });

  // Browsers don't agree on turning these, so what staff saw in the frame is not known.
  it("refuses to cut a WebP stored sideways, and takes it whole", async () => {
    const file = await sidewaysPhoto({ width: 800, height: 1200 }, "webp");

    const response = await upload(file, { query: crop(0, 0, 480, 270) });
    expect(response.status).toBe(415);
    await expectNothingSaved();

    expect((await upload(file)).status).toBe(201);
    expect(await db.query.images.findMany()).toMatchObject([
      { width: 800, height: 1200 },
    ]);
  });

  it.each([
    ["of another shape", crop(0, 0, 400, 400)],
    ["a pixel too tall", crop(0, 0, 480, 271)],
    ["that starts before the photo", crop(-1, 0, 480, 270)],
    ["without a size", crop(0, 0, 0, 0)],
    ["with half pixels", crop(0.5, 0, 480, 270)],
    ["that is not numbers", { ...crop(0, 0, 480, 270), left: "izquierda" }],
    ["with a side left empty", { ...crop(0, 0, 480, 270), left: "" }],
    ["with a side in base 16", { ...crop(0, 0, 480, 270), left: "0x10" }],
    ["with a side as a power", { ...crop(0, 0, 480, 270), left: "1e1" }],
    ["without its height", { alt: "a", left: "0", top: "0", width: "480" }],
  ])("refuses a crop box %s, and saves nothing", async (_what, query) => {
    const file = await photo({ width: 800, height: 1200 }).jpeg().toBuffer();

    expect((await upload(file, { query })).status).toBe(400);
    await expectNothingSaved();
  });

  it.each([
    [
      "an SVG",
      () =>
        Buffer.from(
          '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>',
        ),
    ],
    ["a GIF", () => photo({ width: 9, height: 9 }).gif().toBuffer()],
    ["a TIFF", () => photo({ width: 9, height: 9 }).tiff().toBuffer()],
    ["an AVIF", () => photo({ width: 90, height: 90 }).avif().toBuffer()],
    ["a web page", () => Buffer.from("<html><script>1</script></html>")],
    ["an empty file", () => Buffer.alloc(0)],
    [
      "half a photo",
      async () => {
        const whole = await photo({ width: 900, height: 900 }).png().toBuffer();
        return whole.subarray(0, whole.length / 2);
      },
    ],
  ])("refuses %s and saves nothing", async (_what, make) => {
    const logged = vi.spyOn(console, "error").mockReturnValue();

    const response = await upload(new Uint8Array(await make()));

    expect(response.status).toBe(422);
    expect(logged).toHaveBeenCalledOnce();
    logged.mockRestore();
    await expectNothingSaved();
  });

  it("takes a file of exactly 15 MB, and refuses one byte more", async () => {
    const image = await photo({ width: 300, height: 200 }).jpeg().toBuffer();
    const file = Buffer.alloc(maxBytes + 1);
    image.copy(file);

    expect((await upload(file)).status).toBe(413);
    await expectNothingSaved();

    expect((await upload(file.subarray(0, maxBytes))).status).toBe(201);
  });

  it("stops reading a body that never says its size once it is over 15 MB", async () => {
    let sent = 0;
    const endless = new ReadableStream<Uint8Array>({
      pull(controller) {
        sent += 1024 * 1024;
        controller.enqueue(new Uint8Array(1024 * 1024));
      },
    });

    expect((await upload(endless)).status).toBe(413);

    expect(sent).toBeLessThan(20 * 1024 * 1024);
    await expectNothingSaved();
  });

  it("saves nothing when the browser gives up half way", async () => {
    const broken = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(1024));
      },
      pull(controller) {
        controller.error(new Error("aborted"));
      },
    });

    expect((await upload(broken)).status).toBe(400);
    await expectNothingSaved();
  });

  it.each([
    ["no description", {}],
    ["a blank description", { alt: "   " }],
    ["a description over 300 characters", { alt: "a".repeat(301) }],
  ])("refuses %s and saves nothing", async (_what, query) => {
    const file = await photo().jpeg().toBuffer();

    expect((await upload(file, { query })).status).toBe(400);
    await expectNothingSaved();
  });

  it("refuses a request without a file", async () => {
    expect((await upload(null)).status).toBe(400);
    await expectNothingSaved();
  });

  it("refuses someone who is not logged in, and saves nothing", async () => {
    logOutOfRequest();

    const response = await upload(await photo().jpeg().toBuffer());

    expect(response.status).toBe(401);
    await expectNothingSaved();
  });

  it.each([
    ["the public site", "http://localhost:3000"],
    ["another site", "https://example.com"],
    ["nowhere it says", null],
  ])(
    "refuses a request sent from %s, and saves nothing",
    async (_where, origin) => {
      const file = await photo().jpeg().toBuffer();

      expect((await upload(file, { origin })).status).toBe(403);
      await expectNothingSaved();
    },
  );

  it("leaves no file behind when its row can't be saved", async () => {
    await db.execute(
      sql`alter table ${images} add constraint refuse_all check (false)`,
    );
    try {
      await expect(upload(await photo().jpeg().toBuffer())).rejects.toThrow();
    } finally {
      await db.execute(sql`alter table ${images} drop constraint refuse_all`);
    }

    await expectNothingSaved();
  });
});
