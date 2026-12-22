import { expect, test } from "@playwright/test";

import { saveImage } from "../../helpers/images";

for (const path of ["/admin", "/api/auth/session", "/no-existe"]) {
  test(`${path} on the main address is the Spanish 404`, async ({ page }) => {
    const response = await page.goto(path);

    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { name: "Página no encontrada" }),
    ).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.lang)).toBe("es");
  });
}

test("photos can't be uploaded from the main address", async ({ request }) => {
  expect((await request.post("/api/images")).status()).toBe(404);
});

test("a photo is sent on the main address too, to be kept forever", async ({
  request,
}) => {
  const { filename } = await saveImage();

  const response = await request.get(`/media/${filename}`);

  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toBe(
    "public, max-age=31536000, immutable",
  );
  expect((await request.get("/media/no-existe.webp")).status()).toBe(404);
});
