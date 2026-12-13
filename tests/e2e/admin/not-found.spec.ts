import { expect, test } from "@playwright/test";

test("an unknown admin address is the Spanish 404", async ({ page }) => {
  const response = await page.goto("/no-existe");

  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "Página no encontrada" }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.lang)).toBe("es");
});
