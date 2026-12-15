import { expect, test } from "@playwright/test";

import { logInBrowser } from "../../helpers/logInBrowser";

test("Inicio without a session leads to the login screen", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveURL("/login");
  await expect(
    page.getByRole("heading", { name: "Ingresar al panel" }),
  ).toBeVisible();
});

test("a logged-in staff member sees Inicio", async ({ context, page }) => {
  await logInBrowser(context, "inicio@botica.test");

  await page.goto("/");

  await expect(page.getByRole("heading", { name: "BOTICA" })).toBeVisible();
  await expect(
    page.getByText("La administración está en construcción."),
  ).toBeVisible();
});

test("Cerrar sesión ends the session and leads to the login screen", async ({
  context,
  page,
}) => {
  await logInBrowser(context, "salir@botica.test");
  await page.goto("/");

  await page.getByRole("button", { name: "Cerrar sesión" }).click();

  await expect(page).toHaveURL("/login");
  await page.goto("/");
  await expect(page).toHaveURL("/login");
});
