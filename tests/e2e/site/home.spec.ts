import { expect, test } from "@playwright/test";

test("the main address shows the site placeholder in Spanish", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "BOTICA" })).toBeVisible();
  await expect(page.getByText("El sitio está en construcción.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.lang)).toBe("es");
});
