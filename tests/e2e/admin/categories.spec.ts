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

test("an Administrador creates a category and goes back to the list", async ({
  context,
  page,
}) => {
  await logInBrowser(context, "crear@botica.test", "admin");
  await page.goto("/categories");
  await page.getByRole("link", { name: "Nueva categoría" }).click();

  await expect(page).toHaveURL("/categories/new");
  await expect(
    page.getByRole("heading", { name: "Nueva categoría" }),
  ).toBeVisible();
  await expect(menuLink(page)).toHaveAttribute("data-active");

  const name = page.getByRole("textbox", { name: "Nombre" });
  const description = page.getByRole("textbox", { name: "Descripción" });
  await name.fill("¡Interior Campaña!");

  await expect(page.getByText("0 / 160")).toBeVisible();
  await description.fill("Los pueblos. ");
  await expect(page.getByText("12 / 160")).toBeVisible();
  await expect(description).toHaveAccessibleDescription(
    "Sale debajo del nombre y en Google. 12 / 160",
  );

  await page.getByRole("button", { name: "Guardar" }).click();

  await expect(page).toHaveURL("/categories");
  await expect(
    page.getByRole("dialog", { name: "Categoría creada" }),
  ).toBeVisible();
  await expect(page.getByRole("row")).toHaveText([
    /Nombre.*Descripción.*Dirección/,
    /¡Interior Campaña!.*Los pueblos\..*\/category\/interior-campana/,
  ]);

  await page.getByRole("link", { name: "Nueva categoría" }).click();
  await expect(name).toHaveValue("");
  await expect(description).toHaveValue("");
});

test("a mistake shows under its field and keeps what was typed", async ({
  context,
  page,
}) => {
  await db.insert(categories).values({ name: "Política", slug: "politica" });
  await logInBrowser(context, "errores@botica.test", "admin");
  await page.goto("/categories/new");

  const name = page.getByRole("textbox", { name: "Nombre" });
  const description = page.getByRole("textbox", { name: "Descripción" });
  const save = page.getByRole("button", { name: "Guardar" });

  await description.fill("a".repeat(161));
  await save.click();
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
  await save.click();
  await expect(name).toHaveAccessibleDescription(
    "Ya existe una categoría con ese nombre.",
  );
  await expect(name).toHaveValue("POLITICA");
  await expect(description).toHaveValue("Los partidos.");
  await expect(page).toHaveURL("/categories/new");

  await name.fill("Partidos");
  await expect(name).toHaveAccessibleDescription("");
  await save.click();
  await expect(page).toHaveURL("/categories");
  await expect(
    page.getByRole("cell", { name: "Partidos", exact: true }),
  ).toBeVisible();
});

test("Guardar waits while it saves, and a general error shows in a toast", async ({
  context,
  page,
}) => {
  const staff = await logInBrowser(context, "general@botica.test", "admin");
  await page.goto("/categories/new");
  const name = page.getByRole("textbox", { name: "Nombre" });
  const save = page.getByRole("button", { name: "Guardar" });
  const toasts = page.getByRole("region", { name: "Notifications" });
  await name.fill("Turismo");

  let dropRequest = () => {};
  const dropped = new Promise<void>((resolve) => {
    dropRequest = resolve;
  });
  await page.route("/categories/new", async (route) => {
    await dropped;
    await route.abort();
  });
  await save.click();
  await expect(save).toBeDisabled();
  dropRequest();
  await expect(
    toasts.getByText("No se pudo completar el pedido. Inténtelo de nuevo."),
  ).toBeVisible();
  await expect(save).toBeEnabled();
  await expect(name).toHaveValue("Turismo");
  await page.unroute("/categories/new");

  await db
    .update(user)
    .set({ role: "guest" })
    .where(eq(user.email, staff.email));
  await save.click();
  await expect(toasts.getByText("No tiene permiso")).toBeVisible();
  await expect(name).toHaveValue("Turismo");
  expect(await db.$count(categories)).toBe(0);
});

test("Guardar stays disabled until the list shows", async ({
  context,
  page,
}) => {
  await logInBrowser(context, "espera@botica.test", "admin");
  await page.goto("/categories/new");
  let showList = () => {};
  const listAllowed = new Promise<void>((resolve) => {
    showList = resolve;
  });
  await page.route(/\/categories\?/, async (route) => {
    await listAllowed;
    await route.continue();
  });
  const name = page.getByRole("textbox", { name: "Nombre" });

  await name.fill("Turismo");
  await page.getByRole("button", { name: "Guardar" }).click();

  await expect(
    page.getByRole("dialog", { name: "Categoría creada" }),
  ).toBeVisible();
  await expect(name).toHaveValue("Turismo");
  await expect(page.getByRole("button", { name: "Guardar" })).toBeDisabled();
  showList();
  await expect(
    page.getByRole("cell", { name: "Turismo", exact: true }),
  ).toBeVisible();
});

test("an Invitado can't open the new form", async ({ context, page }) => {
  await logInBrowser(context, "invitado-nueva@botica.test", "guest");

  await page.goto("/categories/new");

  await expect(
    page.getByRole("heading", { name: "No tiene permiso" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Guardar" })).toHaveCount(0);
});

test("an Administrador renames a category, whose old address shows on its form", async ({
  context,
  page,
}) => {
  await db.insert(categories).values([
    { name: "Politca", slug: "politca", description: "Los partidos." },
    { name: "Turismo", slug: "turismo" },
  ]);
  await logInBrowser(context, "renombrar@botica.test", "admin");
  await page.goto("/categories");
  await page.getByRole("link", { name: "Politca" }).click();

  const name = page.getByRole("textbox", { name: "Nombre" });
  const description = page.getByRole("textbox", { name: "Descripción" });
  await expect(page).toHaveURL(/\/categories\/\d+$/);
  await expect(page.getByRole("heading", { name: "Politca" })).toBeVisible();
  await expect(menuLink(page)).toHaveAttribute("data-active");
  await expect(name).toHaveValue("Politca");
  await expect(description).toHaveValue("Los partidos.");
  await expect(page.getByText("13 / 160")).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveCount(2);
  await expect(page.getByRole("definition")).toHaveText([
    "/category/politca",
    "Ninguna",
  ]);

  await name.fill("Política");
  await page.getByRole("button", { name: "Guardar" }).click();

  await expect(page).toHaveURL("/categories");
  await expect(
    page.getByRole("dialog", { name: "Cambios guardados" }),
  ).toBeVisible();
  await expect(page.getByRole("row")).toHaveText([
    /Nombre.*Descripción.*Dirección/,
    /Política.*Los partidos\..*\/category\/politica/,
    /Turismo.*\/category\/turismo/,
  ]);

  await page.getByRole("link", { name: "Política" }).click();
  await expect(page.getByRole("heading", { name: "Política" })).toBeVisible();
  await expect(name).toHaveValue("Política");
  await expect(page.getByRole("definition")).toHaveText([
    "/category/politica",
    "/category/politca",
  ]);
  await expect(page.getByRole("textbox")).toHaveCount(2);
});

test("a saved change stays on the form until the list shows", async ({
  context,
  page,
}) => {
  const [saved] = await db
    .insert(categories)
    .values({ name: "Politca", slug: "politca" })
    .returning();
  await logInBrowser(context, "espera-cambio@botica.test", "admin");
  await page.goto(`/categories/${saved!.id}`);
  let showList = () => {};
  const listAllowed = new Promise<void>((resolve) => {
    showList = resolve;
  });
  await page.route(/\/categories\?/, async (route) => {
    await listAllowed;
    await route.continue();
  });
  const name = page.getByRole("textbox", { name: "Nombre" });
  await expect(name).toHaveValue("Politca");

  await name.fill("Política");
  await page.getByRole("button", { name: "Guardar" }).click();

  await expect(
    page.getByRole("dialog", { name: "Cambios guardados" }),
  ).toBeVisible();
  await expect(name).toHaveValue("Política");
  await expect(page.getByRole("button", { name: "Guardar" })).toBeDisabled();
  showList();
  await expect(page.getByRole("link", { name: "Política" })).toBeVisible();
});

test("a category opened again shows what is saved today", async ({
  context,
  page,
}) => {
  await db.insert(categories).values({ name: "Campo", slug: "campo" });
  await logInBrowser(context, "reabrir@botica.test", "admin");
  await page.goto("/categories");
  const name = page.getByRole("textbox", { name: "Nombre" });
  const campo = page.getByRole("link", { name: "Campo" });

  await campo.click();
  await expect(name).toHaveValue("Campo");
  await menuLink(page).click();
  await expect(page).toHaveURL("/categories");
  await expect(campo).toBeVisible();

  await db.update(categories).set({ name: "Interior", slug: "interior" });
  await campo.click();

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
  await logInBrowser(context, "abandonar@botica.test", "admin");
  await page.goto("/categories");
  const name = page.getByRole("textbox", { name: "Nombre" });
  const description = page.getByRole("textbox", { name: "Descripción" });
  const campo = page.getByRole("link", { name: "Campo" });

  await campo.click();
  await description.fill("");
  await name.fill("Turismo");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(name).toHaveAccessibleDescription(
    "Ya existe una categoría con ese nombre.",
  );
  await menuLink(page).click();
  await expect(page).toHaveURL("/categories");
  await campo.click();

  await expect(name).toHaveValue("Campo");
  await expect(name).toHaveAccessibleDescription("");
  await expect(description).toHaveValue("Los pueblos.");
  await expect(page.getByText("12 / 160")).toBeVisible();

  await name.fill("Interior");
  await menuLink(page).click();
  await expect(page).toHaveURL("/categories");
  await expect(campo).toBeVisible();
  await page.goBack();
  await expect(name).toHaveValue("Campo");
});

test("a new category left without saving starts empty again", async ({
  context,
  page,
}) => {
  await logInBrowser(context, "abandonar-nueva@botica.test", "admin");
  await page.goto("/categories");
  const name = page.getByRole("textbox", { name: "Nombre" });
  const create = page.getByRole("link", { name: "Nueva categoría" });

  await create.click();
  await name.fill("¡!");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(name).toHaveAccessibleDescription(
    "El nombre debe tener letras o números.",
  );
  await menuLink(page).click();
  await expect(page).toHaveURL("/categories");
  await create.click();

  await expect(name).toHaveValue("");
  await expect(name).toHaveAccessibleDescription("");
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
  await logInBrowser(context, "rechazo@botica.test", "admin");
  await page.goto(`/categories/${saved!.id}`);
  const name = page.getByRole("textbox", { name: "Nombre" });
  const save = page.getByRole("button", { name: "Guardar" });
  await expect(name).toHaveValue("Campo");

  await name.fill("TURISMO");
  await save.click();
  await expect(name).toHaveAccessibleDescription(
    "Ya existe una categoría con ese nombre.",
  );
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
    /Nombre.*Descripción.*Dirección/,
    /Turismo.*\/category\/turismo/,
  ]);
});

for (const id of ["999999", "turismo", "99999999999"]) {
  test(`/categories/${id}, which no category has, is the admin's 404`, async ({
    context,
    page,
  }) => {
    await logInBrowser(context, `perdida-${id}@botica.test`, "admin");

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
  await logInBrowser(context, "invitado-editar@botica.test", "guest");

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
  await logInBrowser(context, "cancelar@botica.test", "admin");
  await page.goto("/categories/new");
  await expect(
    page.getByRole("heading", { name: "Nueva categoría" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Eliminar" })).toHaveCount(0);

  await page.goto(`/categories/${saved!.id}`);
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
  await logInBrowser(context, "atras@botica.test", "admin");
  await page.goto("/categories");
  await page.getByRole("link", { name: "Turismo" }).click();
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
  await logInBrowser(context, "borrar@botica.test", "admin");
  await page.goto("/categories");
  await page.getByRole("link", { name: "Turismo" }).click();
  await page.getByRole("button", { name: "Eliminar" }).click();
  const confirmation = page.getByRole("alertdialog", {
    name: "¿Eliminar Turismo?",
  });
  const confirm = confirmation.getByRole("button", { name: "Eliminar" });

  let sendRequest = () => {};
  const requestAllowed = new Promise<void>((resolve) => {
    sendRequest = resolve;
  });
  await page.route(/\/categories\/\d+$/, async (route) => {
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
    /Nombre.*Descripción.*Dirección/,
    /Deportes.*\/category\/deportes/,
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
  await logInBrowser(context, "ya-borrada@botica.test", "admin");
  await page.goto(`/categories/${saved!.id}`);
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

test("a category's page shows the way back, its dates and its addresses", async ({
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
  await logInBrowser(context, "ruta@botica.test", "admin");
  await page.goto(`/categories/${saved!.id}`);
  const trail = page.getByRole("navigation", { name: "Ruta" });

  await expect(trail).toHaveText("CategoríasTurismo");
  await expect(
    page.getByText(
      "Creada el 3 de diciembre de 2026 · Último cambio el 16 de diciembre de 2026",
    ),
  ).toBeVisible();
  await expect(page.getByRole("definition")).toHaveText([
    "/category/turismo",
    "Ninguna",
  ]);

  await trail.getByRole("link", { name: "Categorías" }).click();
  await expect(page).toHaveURL("/categories");

  await page.getByRole("link", { name: "Nueva categoría" }).click();
  await expect(trail).toHaveText("CategoríasNueva categoría");
  await expect(
    page.getByText(/Creada el/).filter({ visible: true }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Eliminar" })).toHaveCount(0);
});
