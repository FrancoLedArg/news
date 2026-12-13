import { expect, test } from "@playwright/test";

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
