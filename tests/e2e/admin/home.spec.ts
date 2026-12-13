import { expect, test } from "@playwright/test";

import { pageBackground } from "../../helpers/pageBackground";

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

for (const { colorScheme, background, text } of [
  {
    colorScheme: "light",
    background: "rgb(255, 255, 255)",
    text: "rgb(20, 20, 20)",
  },
  {
    colorScheme: "dark",
    background: "rgb(20, 20, 20)",
    text: "rgb(236, 236, 236)",
  },
] as const) {
  test(`the admin follows the system's ${colorScheme} mode in look A`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "BOTICA" })).toHaveCSS(
      "color",
      text,
    );
    await expect.poll(() => pageBackground(page)).toBe(background);
  });
}
