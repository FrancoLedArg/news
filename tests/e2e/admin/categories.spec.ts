import { expect, test, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import { categories } from "@/lib/db/schema";

import { logInBrowser } from "../../helpers/logInBrowser";

function menuLink(page: Page) {
  return page
    .getByRole("navigation", { name: "Menú" })
    .getByRole("link", { name: "Categorías" });
}

// Leaves both fields wrong, then types a name with the page's timers held, as a busy computer does.
async function typeNameAfterRefusal(page: Page, submit: string) {
  const name = page.getByRole("textbox", { name: "Nombre" });
  const description = page.getByRole("textbox", { name: "Descripción" });
  await name.fill("");
  await description.fill("a".repeat(161));

  await page.clock.pauseAt(Date.now() + 1000);
  await page.getByRole("button", { name: submit }).click();
  await expect(name).toHaveAccessibleDescription("Escriba el nombre.");
  await page.keyboard.type("Cam");
  await page.clock.runFor(1000);
  await page.keyboard.type("po");

  await expect(name).toHaveValue("Campo");
  await expect(description).toHaveValue("a".repeat(161));
}

test.beforeEach(async () => {
  await db.delete(categories);
});

test("an Administrador sees every category, newest first, with its address and how many there are", async ({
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
  await logInBrowser(context, "lista", "admin");

  await page.goto("/categories");

  await expect(page.getByRole("heading", { name: "Categorías" })).toBeVisible();
  await expect(page.getByRole("row")).toHaveText([
    "NombreDirección",
    "Deportes/category/deportes",
    "Ámbito rural/category/ambito-rural",
    "cultura/category/cultura",
    "Turismo/category/turismo",
  ]);
  await expect(page.getByText("4 categorías")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Páginas" })).toHaveCount(
    0,
  );
});

test("the list fills the page's height, even with one category, which it counts in the singular", async ({
  context,
  page,
}) => {
  await db.insert(categories).values({ name: "Turismo", slug: "turismo" });
  await logInBrowser(context, "alto", "admin");

  await page.goto("/categories");

  const count = page.getByText("1 categoría");
  await expect(count).toBeVisible();
  const box = await count.boundingBox();
  expect(page.viewportSize()!.height - box!.y).toBeLessThan(80);

  await page
    .getByRole("searchbox", { name: "Buscar categorías" })
    .fill("turismo");
  await expect(page.getByText("1 de 1 categoría")).toBeVisible();
});

test("search finds names without minding accents or capitals, and stays in the address", async ({
  context,
  page,
}) => {
  await db.insert(categories).values([
    { name: "Política", slug: "politica" },
    { name: "Policiales", slug: "policiales" },
    { name: "Interior Campaña", slug: "interior-campana" },
    { name: "Turismo", slug: "turismo" },
  ]);
  await logInBrowser(context, "buscar", "admin");
  await page.goto("/categories");
  const search = page.getByRole("searchbox", { name: "Buscar categorías" });

  await search.pressSequentially("POLI");
  await expect(page).toHaveURL("/categories?q=POLI");
  await expect(page.getByRole("row")).toHaveText([
    "NombreDirección",
    "Policiales/category/policiales",
    "Política/category/politica",
  ]);
  await expect(page.getByText("2 de 4 categorías")).toBeVisible();
  await expect(search).toBeFocused();

  await search.fill("politica");
  await expect(page.getByRole("row")).toHaveText([
    "NombreDirección",
    "Política/category/politica",
  ]);
  await search.clear();
  await search.pressSequentially("interior cam");
  await expect(search).toHaveValue("interior cam");
  await expect(page).toHaveURL("/categories?q=interior+cam");

  await search.fill("campaña");
  await expect(page).toHaveURL("/categories?q=campa%C3%B1a");
  await expect(page.getByRole("row")).toHaveText([
    "NombreDirección",
    "Interior Campaña/category/interior-campana",
  ]);
  await expect(page.getByText("1 de 4 categorías")).toBeVisible();

  await page.reload();
  await expect(search).toHaveValue("campaña");
  await expect(page.getByRole("row")).toHaveCount(2);

  await search.fill("deportes");
  await expect(page.getByText("Ninguna categoría coincide.")).toBeVisible();
  await expect(
    page.getByText("No hay categorías con «deportes» en el nombre."),
  ).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);

  await search.clear();
  await expect(page).toHaveURL("/categories");
  await expect(page.getByText("4 categorías")).toBeVisible();
});

test("Ordenar sorts by creation date, and looks active away from Más recientes", async ({
  context,
  page,
}) => {
  await db.insert(categories).values([
    {
      name: "Deportes",
      slug: "deportes",
      createdAt: new Date("2026-12-02T12:00:00Z"),
    },
    {
      name: "Ámbito rural",
      slug: "ambito-rural",
      createdAt: new Date("2026-12-03T12:00:00Z"),
    },
    {
      name: "Turismo",
      slug: "turismo",
      createdAt: new Date("2026-12-01T12:00:00Z"),
    },
  ]);
  await logInBrowser(context, "ordenar", "admin");
  await page.goto("/categories");
  const sort = page.getByRole("button", { name: "Ordenar", exact: true });
  const names = page.getByRole("table").getByRole("link");

  await expect(names).toHaveText(["Ámbito rural", "Deportes", "Turismo"]);
  await expect(sort).not.toHaveAttribute("data-active");

  await sort.click();
  await expect(page.getByRole("menuitemradio")).toHaveText([
    "Más recientes",
    "Más antiguas",
  ]);
  await expect(
    page.getByRole("menuitemradio", { name: "Más recientes" }),
  ).toBeChecked();
  await page.getByRole("menuitemradio", { name: "Más antiguas" }).click();
  await expect(page).toHaveURL("/categories?order=oldest");
  await expect(names).toHaveText(["Turismo", "Deportes", "Ámbito rural"]);
  await expect(sort).toHaveAttribute("data-active");

  await sort.click();
  await page.getByRole("menuitemradio", { name: "Más recientes" }).click();
  await expect(page).toHaveURL("/categories");
  await expect(sort).not.toHaveAttribute("data-active");
});

test("20 categories fit on a page, and the pages keep the search", async ({
  context,
  page,
}) => {
  await db.insert(categories).values(
    Array.from({ length: 45 }, (_, i) => {
      const name = `Tema ${String(i + 1).padStart(2, "0")}`;
      return { name, slug: name.toLowerCase().replace(" ", "-") };
    }),
  );
  await db.insert(categories).values({ name: "Turismo", slug: "turismo" });
  await logInBrowser(context, "paginas", "admin");
  await page.goto("/categories");
  const pages = page.getByRole("navigation", { name: "Páginas" });
  const names = page.getByRole("table").getByRole("link");

  await expect(page.getByText("46 categorías")).toBeVisible();
  await expect(names).toHaveCount(20);
  await expect(names.first()).toHaveText("Turismo");
  await expect(pages.getByRole("link", { name: "1" })).toHaveAttribute(
    "aria-current",
    "page",
  );

  await pages.getByRole("link", { name: "2" }).click();
  await expect(page).toHaveURL("/categories?page=2");
  await expect(names.first()).toHaveText("Tema 26");

  await pages.getByRole("link", { name: "Página siguiente" }).click();
  await expect(page).toHaveURL("/categories?page=3");
  await expect(names).toHaveText([
    "Tema 06",
    "Tema 05",
    "Tema 04",
    "Tema 03",
    "Tema 02",
    "Tema 01",
  ]);

  await page.getByRole("searchbox", { name: "Buscar categorías" }).fill("tema");
  await expect(page).toHaveURL("/categories?q=tema");
  await expect(page.getByText("45 de 46 categorías")).toBeVisible();
  await pages.getByRole("link", { name: "3" }).click();
  await expect(page).toHaveURL("/categories?q=tema&page=3");
  await expect(names).toHaveCount(5);

  await page.goto("/categories?page=9");
  await expect(
    page.getByRole("heading", { name: "Página no encontrada" }),
  ).toBeVisible();
});

test("on a laptop the rows scroll inside the table, which keeps its heads and count in view", async ({
  context,
  page,
}) => {
  await db.insert(categories).values(
    Array.from({ length: 25 }, (_, i) => {
      const name = `Tema ${String(i + 1).padStart(2, "0")}`;
      return { name, slug: name.toLowerCase().replace(" ", "-") };
    }),
  );
  await logInBrowser(context, "desplazar", "admin");
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/categories");
  const lastRow = page.getByRole("link", { name: "Tema 06" });

  await expect(page.getByText("25 categorías")).toBeInViewport();
  await expect(lastRow).not.toBeInViewport();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollHeight <= window.innerHeight,
    ),
  ).toBe(true);

  await lastRow.scrollIntoViewIfNeeded();
  await expect(lastRow).toBeInViewport();
  await expect(
    page.getByRole("columnheader", { name: "Nombre" }),
  ).toBeInViewport();
  await expect(page.getByText("25 categorías")).toBeInViewport();
});

test("a search is 50 characters at most", async ({ context, page }) => {
  await db.insert(categories).values([
    { name: "Política", slug: "politica" },
    { name: "Turismo", slug: "turismo" },
  ]);
  await logInBrowser(context, "tope", "admin");

  await page.goto(`/categories?q=${"a".repeat(51)}`);

  await expect(page.getByText("2 categorías")).toBeVisible();
  await expect(
    page.getByRole("searchbox", { name: "Buscar categorías" }),
  ).toHaveAttribute("maxlength", "50");
});

test("with no categories the list says so", async ({ context, page }) => {
  await logInBrowser(context, "vacia", "admin");

  await page.goto("/categories");

  await expect(page.getByText("Todavía no hay categorías.")).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
});

test("an Administrador reaches Categorías from the menu, which marks it", async ({
  context,
  page,
}) => {
  await logInBrowser(context, "menu-categorias", "admin");
  await page.goto("/");

  const inicio = page.getByRole("link", { name: "Inicio" });
  const categorias = menuLink(page);
  await expect(page.getByRole("listitem")).toHaveText([
    "Inicio",
    "Notas",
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
  const staff = await logInBrowser(context, "invitado", "guest");

  await page.goto("/categories");

  await expect(
    page.getByRole("heading", { name: "No tiene permiso" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: staff.name })).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Menú" }).getByRole("link"),
  ).toHaveText(["Inicio", "Notas", "Ver el sitio"]);
  await expect(menuLink(page)).toHaveCount(0);
});

test("on a phone, tapping Categorías closes the menu and shows the list", async ({
  context,
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await logInBrowser(context, "cajon", "admin");
  await page.goto("/");

  const categorias = menuLink(page);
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

test("on a phone the list shows the name only", async ({ context, page }) => {
  await db.insert(categories).values({ name: "Cultura", slug: "cultura" });
  await logInBrowser(context, "angosta", "admin");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/categories");

  await expect(
    page.getByRole("columnheader").filter({ visible: true }),
  ).toHaveText(["Nombre"]);
  await expect(page.getByRole("table")).toBeInViewport({ ratio: 1 });
});

test("an Administrador creates a category in a dialog over the list", async ({
  context,
  page,
}) => {
  await db.insert(categories).values({ name: "Turismo", slug: "turismo" });
  await logInBrowser(context, "crear", "admin");
  await page.goto("/categories");
  await page.getByRole("button", { name: "Nueva categoría" }).click();

  const dialog = page.getByRole("dialog", { name: "Nueva categoría" });
  const name = dialog.getByRole("textbox", { name: "Nombre" });
  const description = dialog.getByRole("textbox", { name: "Descripción" });
  await expect(dialog).toHaveAccessibleDescription(
    "Sale en el menú del sitio y en Google.",
  );
  await expect(page).toHaveURL("/categories");
  await expect(name).toBeFocused();
  await name.fill("¡Interior Campaña!");

  await expect(dialog.getByText("0 / 160")).toBeVisible();
  await description.fill("Los pueblos. ");
  await expect(dialog.getByText("12 / 160")).toBeVisible();
  await expect(description).toHaveAccessibleDescription(
    "Sale debajo del nombre y en Google. 12 / 160",
  );

  await dialog.getByRole("button", { name: "Crear" }).click();

  await expect(
    page.getByRole("dialog", { name: "Categoría creada" }),
  ).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("row")).toHaveText([
    "NombreDirección",
    "¡Interior Campaña!/category/interior-campana",
    "Turismo/category/turismo",
  ]);
  await expect(page.getByText("2 categorías")).toBeVisible();

  await page.getByRole("button", { name: "Nueva categoría" }).click();
  await expect(name).toHaveValue("");
  await expect(description).toHaveValue("");
});

test("a mistake shows under its field and keeps what was typed", async ({
  context,
  page,
}) => {
  await db.insert(categories).values({ name: "Política", slug: "politica" });
  await logInBrowser(context, "errores", "admin");
  await page.goto("/categories");
  await page.getByRole("button", { name: "Nueva categoría" }).click();

  const dialog = page.getByRole("dialog", { name: "Nueva categoría" });
  const name = dialog.getByRole("textbox", { name: "Nombre" });
  const description = dialog.getByRole("textbox", { name: "Descripción" });
  const create = dialog.getByRole("button", { name: "Crear" });

  await description.fill("a".repeat(161));
  await create.click();
  await expect(name).toHaveAccessibleDescription("Escriba el nombre.");
  await expect(name).toBeFocused();
  await expect(description).toHaveAccessibleDescription(
    "Sale debajo del nombre y en Google. 161 / 160 La descripción puede tener hasta 160 caracteres.",
  );

  await name.fill("¡!");
  await expect(name).toHaveAccessibleDescription(
    "El nombre debe tener letras o números.",
  );

  await name.fill("POLITICA");
  await description.fill("Los partidos.");
  await create.click();
  await expect(name).toHaveAccessibleDescription(
    "Ya existe una categoría con ese nombre.",
  );
  await expect(name).toBeFocused();
  await expect(name).toHaveValue("POLITICA");
  await expect(description).toHaveValue("Los partidos.");

  await name.fill("Partidos");
  await expect(name).toHaveAccessibleDescription("");
  await create.click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole("cell", { name: "Partidos", exact: true }),
  ).toBeVisible();
});

test("letters typed right after a refused new category stay in its name", async ({
  context,
  page,
}) => {
  await logInBrowser(context, "nombre-nuevo", "admin");
  await page.clock.install();
  await page.goto("/categories");
  await page.getByRole("button", { name: "Nueva categoría" }).click();

  await typeNameAfterRefusal(page, "Crear");
});

test("Crear waits while it saves, and a general error shows in a toast", async ({
  context,
  page,
}) => {
  const staff = await logInBrowser(context, "general", "admin");
  await page.goto("/categories");
  await page.getByRole("button", { name: "Nueva categoría" }).click();
  const dialog = page.getByRole("dialog", { name: "Nueva categoría" });
  const name = dialog.getByRole("textbox", { name: "Nombre" });
  const create = dialog.getByRole("button", { name: "Crear" });
  const toasts = page.getByRole("region", { name: "Notifications" });
  await name.fill("Turismo");

  let dropRequest = () => {};
  const dropped = new Promise<void>((resolve) => {
    dropRequest = resolve;
  });
  await page.route("/categories", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    await dropped;
    await route.abort();
  });
  await create.click();
  await expect(create).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "Cancelar" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  dropRequest();
  await expect(
    toasts.getByText("No se pudo completar el pedido. Inténtelo de nuevo."),
  ).toBeVisible();
  await expect(create).toBeEnabled();
  await expect(name).toHaveValue("Turismo");
  await page.unroute("/categories");

  await db
    .update(user)
    .set({ role: "guest" })
    .where(eq(user.email, staff.email));
  await create.click();
  await expect(toasts.getByText("No tiene permiso")).toBeVisible();
  await expect(name).toHaveValue("Turismo");
  expect(await db.$count(categories)).toBe(0);
});

test("a new category left without saving starts empty again", async ({
  context,
  page,
}) => {
  await logInBrowser(context, "abandonar-nueva", "admin");
  await page.goto("/categories");
  const open = page.getByRole("button", { name: "Nueva categoría" });
  const dialog = page.getByRole("dialog", { name: "Nueva categoría" });
  const name = dialog.getByRole("textbox", { name: "Nombre" });

  await open.click();
  await name.fill("¡!");
  await dialog.getByRole("button", { name: "Crear" }).click();
  await expect(name).toHaveAccessibleDescription(
    "El nombre debe tener letras o números.",
  );
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  await expect(dialog).toHaveCount(0);
  await open.click();
  await expect(name).toHaveValue("");
  await expect(name).toHaveAccessibleDescription("");

  await name.fill("Turismo");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await open.click();
  await expect(name).toHaveValue("");

  await page.goto("/");
  await menuLink(page).click();
  await open.click();
  await name.fill("Turismo");
  await page.goBack();
  await expect(page).toHaveURL("/");
  await page.goForward();
  await expect(open).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await open.click();
  await expect(name).toHaveValue("");
  expect(await db.$count(categories)).toBe(0);
});

test("a category's page opens on Resumen, and its tabs leave the address as it is", async ({
  context,
  page,
}) => {
  const [saved] = await db
    .insert(categories)
    .values({
      name: "Turismo",
      slug: "turismo",
      createdAt: new Date("2026-12-03T15:00:00Z"),
      updatedAt: new Date("2026-12-17T02:00:00Z"),
    })
    .returning();
  await logInBrowser(context, "ruta", "admin");
  await page.goto("/categories");
  await page.getByRole("link", { name: "Turismo" }).click();
  const trail = page.getByRole("navigation", { name: "Ruta" });
  const summary = page.getByRole("tab", { name: "Resumen" });
  const settings = page.getByRole("tab", { name: "Configuración" });

  await expect(page).toHaveURL(`/categories/${saved!.id}`);
  await expect(menuLink(page)).toHaveAttribute("data-active");
  await expect(trail).toHaveText("CategoríasTurismo");
  await expect(
    page.getByRole("heading", { name: "Turismo", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Creada el 3 de diciembre de 2026 · Último cambio el 16 de diciembre de 2026",
    ),
  ).toBeVisible();
  await expect(summary).toHaveAttribute("aria-selected", "true");
  await expect(
    page
      .getByRole("tabpanel", { name: "Resumen" })
      .getByText("En construcción"),
  ).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Nombre" })).toBeHidden();

  await settings.click();
  await expect(settings).toHaveAttribute("aria-selected", "true");
  await expect(page).toHaveURL(`/categories/${saved!.id}`);
  const panel = page.getByRole("tabpanel", { name: "Configuración" });
  await expect(panel.getByRole("textbox", { name: "Nombre" })).toHaveValue(
    "Turismo",
  );
  await expect(panel.getByRole("button", { name: "Eliminar" })).toBeVisible();

  await summary.click();
  await expect(summary).toHaveAttribute("aria-selected", "true");

  await trail.getByRole("link", { name: "Categorías" }).click();
  await expect(page).toHaveURL("/categories");
});

test("an Administrador renames a category and stays on its page", async ({
  context,
  page,
}) => {
  const [saved] = await db
    .insert(categories)
    .values([
      { name: "Politca", slug: "politca", description: "Los partidos." },
      { name: "Turismo", slug: "turismo" },
    ])
    .returning();
  await logInBrowser(context, "renombrar", "admin");
  await page.goto(`/categories/${saved!.id}`);
  await page.getByRole("tab", { name: "Configuración" }).click();
  const name = page.getByRole("textbox", { name: "Nombre" });
  const description = page.getByRole("textbox", { name: "Descripción" });
  const save = page.getByRole("button", { name: "Guardar" });
  await expect(name).toHaveValue("Politca");
  await expect(description).toHaveValue("Los partidos.");
  await expect(page.getByText("13 / 160")).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveCount(2);

  await name.fill("Política");
  await save.click();
  await expect(save).toBeDisabled();

  await expect(
    page.getByRole("dialog", { name: "Cambios guardados" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Política", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Ruta" })).toHaveText(
    "CategoríasPolítica",
  );
  await expect(page).toHaveURL(`/categories/${saved!.id}`);
  await expect(name).toHaveValue("Política");
  await expect(save).toBeEnabled();

  await menuLink(page).click();
  await expect(page.getByRole("row")).toHaveText([
    "NombreDirección",
    "Turismo/category/turismo",
    "Política/category/politica",
  ]);
});

test("a category opened again shows what is saved today", async ({
  context,
  page,
}) => {
  await db.insert(categories).values({ name: "Campo", slug: "campo" });
  await logInBrowser(context, "reabrir", "admin");
  await page.goto("/categories");
  const name = page.getByRole("textbox", { name: "Nombre" });
  const campo = page.getByRole("link", { name: "Campo" });
  const settings = page.getByRole("tab", { name: "Configuración" });

  await campo.click();
  await settings.click();
  await expect(name).toHaveValue("Campo");
  await menuLink(page).click();
  await expect(page).toHaveURL("/categories");
  await expect(campo).toBeVisible();

  await db.update(categories).set({ name: "Interior", slug: "interior" });
  await campo.click();
  await settings.click();

  await expect(name).toHaveValue("Interior");
});

test("a category left without saving opens again with what is saved", async ({
  context,
  page,
}) => {
  await db.insert(categories).values([
    { name: "Campo", slug: "campo", description: "Los pueblos." },
    { name: "Turismo", slug: "turismo" },
  ]);
  await logInBrowser(context, "abandonar", "admin");
  await page.goto("/categories");
  const name = page.getByRole("textbox", { name: "Nombre" });
  const description = page.getByRole("textbox", { name: "Descripción" });
  const campo = page.getByRole("link", { name: "Campo" });
  const settings = page.getByRole("tab", { name: "Configuración" });

  await campo.click();
  await settings.click();
  await description.fill("");
  await name.fill("Turismo");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(name).toHaveAccessibleDescription(
    "Ya existe una categoría con ese nombre.",
  );
  await menuLink(page).click();
  await expect(page).toHaveURL("/categories");
  await campo.click();
  await expect(page.getByRole("tab", { name: "Resumen" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await settings.click();

  await expect(name).toHaveValue("Campo");
  await expect(name).toHaveAccessibleDescription("");
  await expect(description).toHaveValue("Los pueblos.");
  await expect(page.getByText("12 / 160")).toBeVisible();

  await name.fill("Interior");
  await menuLink(page).click();
  await expect(page).toHaveURL("/categories");
  await expect(campo).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("tab", { name: "Resumen" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await settings.click();
  await expect(name).toHaveValue("Campo");
});

test("a refused change keeps what was typed, and a deleted category leads back to the list", async ({
  context,
  page,
}) => {
  const [saved] = await db
    .insert(categories)
    .values([
      { name: "Campo", slug: "campo" },
      { name: "Turismo", slug: "turismo" },
    ])
    .returning();
  await logInBrowser(context, "rechazo", "admin");
  await page.goto(`/categories/${saved!.id}`);
  await page.getByRole("tab", { name: "Configuración" }).click();
  const name = page.getByRole("textbox", { name: "Nombre" });
  const save = page.getByRole("button", { name: "Guardar" });
  await expect(name).toHaveValue("Campo");

  await name.fill("TURISMO");
  await save.click();
  await expect(name).toHaveAccessibleDescription(
    "Ya existe una categoría con ese nombre.",
  );
  await expect(name).toBeFocused();
  await expect(name).toHaveValue("TURISMO");

  await name.fill("Interior");
  await db.delete(categories).where(eq(categories.id, saved!.id));
  await save.click();
  await expect(
    page
      .getByRole("region", { name: "Notifications" })
      .getByText("La categoría ya no existe."),
  ).toBeVisible();
  await expect(page).toHaveURL("/categories");
  await expect(page.getByRole("row")).toHaveText([
    "NombreDirección",
    "Turismo/category/turismo",
  ]);
});

test("letters typed right after a refused change stay in the category's name", async ({
  context,
  page,
}) => {
  const [saved] = await db
    .insert(categories)
    .values({ name: "Campo", slug: "campo" })
    .returning();
  await logInBrowser(context, "nombre-corregido", "admin");
  await page.clock.install();
  await page.goto(`/categories/${saved!.id}`);
  await page.getByRole("tab", { name: "Configuración" }).click();

  await typeNameAfterRefusal(page, "Guardar");
});

for (const id of ["999999", "turismo", "new", "99999999999"]) {
  test(`/categories/${id}, which no category has, is the admin's 404`, async ({
    context,
    page,
  }) => {
    await logInBrowser(context, "perdida", "admin");

    await page.goto(`/categories/${id}`);

    await expect(
      page.getByRole("heading", { name: "Página no encontrada" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Categorías" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Guardar" })).toHaveCount(0);
  });
}

test("an Invitado can't open a category", async ({ context, page }) => {
  const [saved] = await db
    .insert(categories)
    .values({ name: "Turismo", slug: "turismo" })
    .returning();
  await logInBrowser(context, "invitado-editar", "guest");

  await page.goto(`/categories/${saved!.id}`);

  await expect(
    page.getByRole("heading", { name: "No tiene permiso" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Guardar" })).toHaveCount(0);
});

test("Cancelar and Esc close the confirmation and keep the category", async ({
  context,
  page,
}) => {
  const [saved] = await db
    .insert(categories)
    .values({ name: "Turismo", slug: "turismo" })
    .returning();
  await logInBrowser(context, "cancelar", "admin");
  await page.goto(`/categories/${saved!.id}`);
  await page.getByRole("tab", { name: "Configuración" }).click();
  const confirmation = page.getByRole("alertdialog", {
    name: "¿Eliminar Turismo?",
  });

  await page.getByRole("button", { name: "Eliminar" }).click();
  await expect(confirmation).toHaveAccessibleDescription(
    "Deja de verse en el menú.",
  );
  await confirmation.getByRole("button", { name: "Cancelar" }).click();
  await expect(confirmation).toHaveCount(0);

  await page.getByRole("button", { name: "Eliminar" }).click();
  await expect(confirmation).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(confirmation).toHaveCount(0);

  await expect(page).toHaveURL(`/categories/${saved!.id}`);
  await expect(page.getByRole("textbox", { name: "Nombre" })).toHaveValue(
    "Turismo",
  );
  expect(await db.$count(categories)).toBe(1);
});

test("a confirmation left with the browser's Back is closed on return", async ({
  context,
  page,
}) => {
  const [saved] = await db
    .insert(categories)
    .values({ name: "Turismo", slug: "turismo" })
    .returning();
  await logInBrowser(context, "atras", "admin");
  await page.goto("/categories");
  await page.getByRole("link", { name: "Turismo" }).click();
  await page.getByRole("tab", { name: "Configuración" }).click();
  await expect(page).toHaveURL(`/categories/${saved!.id}`);
  const confirmation = page.getByRole("alertdialog", {
    name: "¿Eliminar Turismo?",
  });
  await page.getByRole("button", { name: "Eliminar" }).click();
  await expect(confirmation).toBeVisible();

  await page.goBack();
  await expect(page.getByRole("link", { name: "Turismo" })).toBeVisible();
  await page.goForward();

  await expect(
    page.getByRole("heading", { name: "Turismo", exact: true }),
  ).toBeVisible();
  await expect(confirmation).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Resumen" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.getByRole("tab", { name: "Configuración" }).click();
  await expect(page.getByRole("button", { name: "Eliminar" })).toBeEnabled();
});

test("an Administrador deletes a category, which can't be cancelled while it runs, and goes back to the list", async ({
  context,
  page,
}) => {
  await db.insert(categories).values([
    { name: "Turismo", slug: "turismo" },
    { name: "Deportes", slug: "deportes" },
  ]);
  await logInBrowser(context, "borrar", "admin");
  await page.goto("/categories");
  await page.getByRole("link", { name: "Turismo" }).click();
  await page.getByRole("tab", { name: "Configuración" }).click();
  await page.getByRole("button", { name: "Eliminar" }).click();
  const confirmation = page.getByRole("alertdialog", {
    name: "¿Eliminar Turismo?",
  });
  const confirm = confirmation.getByRole("button", { name: "Eliminar" });

  let sendRequest = () => {};
  const requestAllowed = new Promise<void>((resolve) => {
    sendRequest = resolve;
  });
  await page.route(/\/categories\/\d+(\?|$)/, async (route) => {
    if (route.request().method() === "POST") await requestAllowed;
    await route.continue();
  });
  await confirm.click();
  await expect(confirm).toBeDisabled();
  await expect(
    confirmation.getByRole("button", { name: "Cancelar" }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(confirmation).toBeVisible();
  sendRequest();

  await expect(page).toHaveURL("/categories");
  await expect(
    page.getByRole("dialog", { name: "Categoría eliminada" }),
  ).toBeVisible();
  await expect(confirmation).toHaveCount(0);
  await expect(page.getByRole("row")).toHaveText([
    "NombreDirección",
    "Deportes/category/deportes",
  ]);
});

test("deleting a category someone else deleted says so and leads back to the list", async ({
  context,
  page,
}) => {
  const [saved] = await db
    .insert(categories)
    .values({ name: "Turismo", slug: "turismo" })
    .returning();
  await logInBrowser(context, "ya-borrada", "admin");
  await page.goto(`/categories/${saved!.id}`);
  await page.getByRole("tab", { name: "Configuración" }).click();
  await page.getByRole("button", { name: "Eliminar" }).click();
  const confirmation = page.getByRole("alertdialog", {
    name: "¿Eliminar Turismo?",
  });

  await db.delete(categories);
  await confirmation.getByRole("button", { name: "Eliminar" }).click();

  await expect(
    page
      .getByRole("region", { name: "Notifications" })
      .getByText("La categoría ya no existe."),
  ).toBeVisible();
  await expect(confirmation).toHaveCount(0);
  await expect(page).toHaveURL("/categories");
  await expect(page.getByText("Todavía no hay categorías.")).toBeVisible();
});
