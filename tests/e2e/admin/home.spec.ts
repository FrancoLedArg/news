import { expect, test } from "@playwright/test";

import { saveCategory } from "../../helpers/categories";
import { logInBrowser } from "../../helpers/logInBrowser";
import { pageBackground } from "../../helpers/pageBackground";
import { savePost } from "../../helpers/posts";

test("Inicio without a session leads to the login screen", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveURL("/login");
  await expect(
    page.getByRole("heading", { name: "Ingresar al panel" }),
  ).toBeVisible();
});

test("a logged-in staff member sees Inicio", async ({ context, page }) => {
  await logInBrowser(context, "inicio");

  await page.goto("/");

  await expect(page.getByRole("heading", { name: "BOTICA" })).toBeVisible();
  await expect(
    page.getByText("La administración está en construcción."),
  ).toBeVisible();
});

test("each page has its name in the browser's tab", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "pestanas", "admin");
  const cultura = await saveCategory({
    name: "Cultura",
    slug: `cultura-${test.info().testId}`,
  });
  const draft = await savePost({ authorId: admin.id });
  const published = await savePost({
    authorId: admin.id,
    title: "Llueve en Loreto",
    state: "published",
  });

  for (const [path, title] of [
    ["/", "Inicio"],
    ["/posts", "Notas"],
    ["/posts/trash", "Papelera"],
    ["/categories", "Categorías"],
    [`/categories/${cultura.id}`, "Cultura"],
    [`/posts/${draft.id}/edit`, "Nueva nota"],
    [`/posts/${published.id}`, "Llueve en Loreto"],
    [`/posts/${published.id}/edit`, "Llueve en Loreto"],
  ] as const) {
    await page.goto(path);
    await expect(page).toHaveTitle(`${title} · BOTICA`);
  }
});

test("the menu shows Inicio, marked, and Ver el sitio pointing at the site", async ({
  context,
  page,
}) => {
  await logInBrowser(context, "menu");
  await page.goto("/");

  const inicio = page.getByRole("link", { name: "Inicio" });
  await expect(inicio).toBeVisible();
  await expect(inicio).toHaveAttribute("data-active");

  const site = page.getByRole("link", { name: "Ver el sitio" });
  const siteURL = new URL(page.url());
  siteURL.hostname = "localhost";
  await expect(site).toBeVisible();
  await expect(site).toHaveAttribute("href", siteURL.origin);
  await expect(site).toHaveAttribute("target", "_blank");
  await expect(site).not.toHaveAttribute("data-active");
});

test("the name menu opens with Tema and Cerrar sesión", async ({
  context,
  page,
}) => {
  const staff = await logInBrowser(context, "nombre");
  await page.goto("/");

  await page.getByRole("button", { name: staff.name }).click();

  await expect(page.getByRole("menuitem", { name: "Tema" })).toBeVisible();
  await expect(
    page.getByRole("menuitem", { name: "Cerrar sesión" }),
  ).toBeVisible();
});

test("picking Oscuro turns the admin dark", async ({ context, page }) => {
  const staff = await logInBrowser(context, "tema");
  await page.goto("/");

  await expect.poll(() => pageBackground(page)).toBe("rgb(255, 255, 255)");

  await page.getByRole("button", { name: staff.name }).click();
  await page.getByRole("menuitem", { name: "Tema" }).click();
  await page.getByRole("menuitem", { name: "Oscuro" }).click();

  await expect.poll(() => pageBackground(page)).toBe("rgb(10, 10, 10)");
});

test("Cerrar sesión ends the session and leads to the login screen", async ({
  context,
  page,
}) => {
  const staff = await logInBrowser(context, "salir");
  await page.goto("/");

  await page.getByRole("button", { name: staff.name }).click();
  await page.getByRole("menuitem", { name: "Cerrar sesión" }).click();

  await expect(page).toHaveURL("/login");
  await page.goto("/");
  await expect(page).toHaveURL("/login");
});

test("on a phone the menu button opens the drawer with the links", async ({
  context,
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await logInBrowser(context, "telefono");
  await page.goto("/");

  await expect(page.getByRole("link", { name: "Inicio" })).toBeHidden();

  // The first click can land before the narrow window is noticed, so retry until the links show.
  await expect(async () => {
    if (await page.getByRole("link", { name: "Inicio" }).isHidden()) {
      await page.getByRole("button", { name: "Menú" }).click();
    }
    await expect(page.getByRole("link", { name: "Inicio" })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Ver el sitio" }),
    ).toBeVisible();
  }).toPass();
});
