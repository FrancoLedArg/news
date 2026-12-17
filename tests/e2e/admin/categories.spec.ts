import { expect, test } from "@playwright/test";

import { db } from "@/lib/db";
import { categories } from "@/lib/db/schema";

import { logInBrowser } from "../../helpers/logInBrowser";

test.beforeEach(async () => {
  await db.delete(categories);
});

test("an Administrador sees every category, A to Z, with its description and address", async ({
  context,
  page,
}) => {
  await db.insert(categories).values([
    { name: "Turismo", slug: "turismo" },
    {
      name: "cultura",
      slug: "cultura",
      description: "Música, teatro y libros.",
    },
    { name: "Ámbito rural", slug: "ambito-rural" },
    { name: "Deportes", slug: "deportes" },
  ]);
  await logInBrowser(context, "lista@botica.test", "admin");

  await page.goto("/categories");

  await expect(page.getByRole("heading", { name: "Categorías" })).toBeVisible();
  await expect(page.getByRole("row")).toHaveText([
    /Nombre.*Descripción.*Dirección/,
    /Ámbito rural.*\/category\/ambito-rural/,
    /cultura.*Música, teatro y libros\..*\/category\/cultura/,
    /Deportes.*\/category\/deportes/,
    /Turismo.*\/category\/turismo/,
  ]);
});

test("with no categories the list says so", async ({ context, page }) => {
  await logInBrowser(context, "vacia@botica.test", "admin");

  await page.goto("/categories");

  await expect(page.getByText("Todavía no hay categorías.")).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
});

test("an Administrador reaches Categorías from the menu, which marks it", async ({
  context,
  page,
}) => {
  await logInBrowser(context, "menu-categorias@botica.test", "admin");
  await page.goto("/");

  const inicio = page.getByRole("link", { name: "Inicio" });
  const categorias = page.getByRole("link", { name: "Categorías" });
  await expect(page.getByRole("listitem")).toHaveText([
    "Inicio",
    "Categorías",
    "Ver el sitio",
    "menu-categorias",
  ]);
  await expect(inicio).toHaveAttribute("data-active");
  await expect(categorias).not.toHaveAttribute("data-active");

  await categorias.click();

  await expect(page).toHaveURL("/categories");
  await expect(page.getByRole("heading", { name: "Categorías" })).toBeVisible();
  await expect(categorias).toHaveAttribute("data-active");
  await expect(inicio).not.toHaveAttribute("data-active");
});

test("an Invitado sees no Categorías link and can't open its address", async ({
  context,
  page,
}) => {
  const staff = await logInBrowser(context, "invitado@botica.test", "guest");

  await page.goto("/categories");

  await expect(
    page.getByRole("heading", { name: "No tiene permiso" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: staff.name })).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveText([
    "Inicio",
    "Ver el sitio",
    staff.name,
  ]);
  await expect(page.getByRole("link", { name: "Categorías" })).toHaveCount(0);
});

test("on a phone, tapping Categorías closes the menu and shows the list", async ({
  context,
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await logInBrowser(context, "cajon@botica.test", "admin");
  await page.goto("/");

  const categorias = page.getByRole("link", { name: "Categorías" });
  // The first click can land before the narrow window is noticed, so retry until the links show.
  await expect(async () => {
    if (await categorias.isHidden()) {
      await page.getByRole("button", { name: "Menú" }).click();
    }
    await expect(categorias).toBeVisible();
  }).toPass();
  await categorias.click();

  await expect(page).toHaveURL("/categories");
  await expect(categorias).toBeHidden();
  await expect(page.getByRole("heading", { name: "Categorías" })).toBeVisible();
});

test("a long description is cut to one line", async ({ context, page }) => {
  await db.insert(categories).values([
    {
      name: "Cultura",
      slug: "cultura",
      description: "Música y teatro. ".repeat(9),
    },
    { name: "Deportes", slug: "deportes", description: "Fútbol." },
    { name: "Turismo", slug: "turismo" },
  ]);
  await logInBrowser(context, "larga@botica.test", "admin");
  await page.goto("/categories");

  const long = await page.getByRole("row", { name: "Cultura" }).boundingBox();
  const short = await page.getByRole("row", { name: "Deportes" }).boundingBox();
  expect(long).not.toBeNull();
  expect(long?.height).toBe(short?.height);
  expect(long?.width).toBe(short?.width);
  await expect(page.getByRole("table")).toBeInViewport({ ratio: 1 });
});

test("small screens hide Descripción first, then Dirección", async ({
  context,
  page,
}) => {
  await db.insert(categories).values({
    name: "Cultura",
    slug: "cultura",
    description: "Música, teatro y libros. ".repeat(6),
  });
  await logInBrowser(context, "angosta@botica.test", "admin");
  await page.goto("/categories");

  const columns = page.getByRole("columnheader");
  await expect(columns).toHaveText(["Nombre", "Descripción", "Dirección"]);

  await page.setViewportSize({ width: 800, height: 900 });
  await expect(columns.filter({ visible: true })).toHaveText([
    "Nombre",
    "Dirección",
  ]);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(columns.filter({ visible: true })).toHaveText(["Nombre"]);
});
