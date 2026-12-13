import { expect, test } from "@playwright/test";

import { pageBackground } from "../../helpers/pageBackground";

test("the main address shows the site placeholder in Spanish", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "BOTICA" })).toBeVisible();
  await expect(page.getByText("El sitio está en construcción.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.lang)).toBe("es");
});

test("the site reads in Archivo, ink on paper", async ({ page }) => {
  await page.goto("/");

  const heading = page.getByRole("heading", { name: "BOTICA" });
  await expect(heading).toHaveCSS("font-family", /Archivo/);
  await expect(heading).toHaveCSS("color", "rgb(27, 27, 25)");
  await expect.poll(() => pageBackground(page)).toBe("rgb(244, 244, 240)");
});
