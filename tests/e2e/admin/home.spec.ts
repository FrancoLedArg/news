import { expect, test } from "@playwright/test";

test("the admin address shows the admin placeholder in Spanish", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "BOTICA" })).toBeVisible();
  await expect(
    page.getByText("La administración está en construcción."),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.lang)).toBe("es");
});
