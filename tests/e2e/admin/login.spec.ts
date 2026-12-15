import { expect, test } from "@playwright/test";

import { logInBrowser } from "../../helpers/logInBrowser";
import { pageBackground } from "../../helpers/pageBackground";
import { saveStaff } from "../../helpers/testAuth";

test("the login screen has no admin menu", async ({ page }) => {
  await page.goto("/login");

  await expect(
    page.getByRole("heading", { name: "Ingresar al panel" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Inicio" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Ver el sitio" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Menú" })).toHaveCount(0);
});

test("asking for a code leads to the code step", async ({ page }) => {
  await page.goto("/login");

  await expect(
    page.getByRole("heading", { name: "Ingresar al panel" }),
  ).toBeVisible();
  await page.getByLabel("Correo electrónico").fill("alguien@botica.test");
  await page.getByRole("button", { name: "Enviar código" }).click();

  await expect(
    page.getByRole("heading", { name: "Revise su correo" }),
  ).toBeVisible();
  await expect(page.getByText("alguien@botica.test")).toBeVisible();
});

test("a malformed address is caught before sending", async ({ page }) => {
  await page.goto("/login");

  await page.getByLabel("Correo electrónico").fill("alguien");
  await page.getByRole("button", { name: "Enviar código" }).click();

  await expect(
    page.getByText("Escriba un correo electrónico válido."),
  ).toBeVisible();
});

test("Usar otro correo goes back to the first step", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill("alguien@botica.test");
  await page.getByRole("button", { name: "Enviar código" }).click();

  await page.getByRole("button", { name: "Usar otro correo" }).click();

  await expect(
    page.getByRole("heading", { name: "Ingresar al panel" }),
  ).toBeVisible();
  await expect(page.getByLabel("Correo electrónico")).toHaveValue(
    "alguien@botica.test",
  );
});

test("an unknown address sees the same code step", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill("nadie@botica.test");
  await page.getByRole("button", { name: "Enviar código" }).click();

  await expect(
    page.getByRole("heading", { name: "Revise su correo" }),
  ).toBeVisible();
});

test("a wrong code shows an error", async ({ page }) => {
  await saveStaff("equivocado@botica.test");
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill("equivocado@botica.test");
  await page.getByRole("button", { name: "Enviar código" }).click();

  await page.getByLabel("Código").fill("000000");
  await page.getByRole("button", { name: "Ingresar" }).click();

  await expect(page.getByText("El código no es correcto.")).toBeVisible();
});

test("a logged-in visit goes to Inicio", async ({ context, page }) => {
  await logInBrowser(context, "con-sesion@botica.test");

  await page.goto("/login");

  await expect(page).toHaveURL("/");
  await expect(
    page.getByText("La administración está en construcción."),
  ).toBeVisible();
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
  test(`the login follows the system's ${colorScheme} mode in look A`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/login");

    await expect(
      page.getByRole("heading", { name: "Ingresar al panel" }),
    ).toHaveCSS("color", text);
    await expect.poll(() => pageBackground(page)).toBe(background);
    expect(await page.evaluate(() => document.documentElement.lang)).toBe("es");
  });
}
