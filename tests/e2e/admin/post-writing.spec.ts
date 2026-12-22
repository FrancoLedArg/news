import { expect, test, type Page } from "@playwright/test";

import { db } from "@/lib/db";
import { categories, posts } from "@/lib/db/schema";

import { saveCategory } from "../../helpers/categories";
import { logInBrowser, saveTestStaff } from "../../helpers/logInBrowser";
import { savePost } from "../../helpers/posts";

test.beforeEach(async () => {
  await db.delete(posts);
  await db.delete(categories);
});

function field(page: Page, name: string) {
  return page.getByRole("textbox", { name, exact: true });
}

function saved(id: number) {
  return db.query.posts.findFirst({
    columns: { title: true, summary: true, body: true },
    where: { id },
    with: { categories: { columns: { name: true }, orderBy: { name: "asc" } } },
  });
}

// The panel's buttons only answer once the page is interactive, and so do the fields.
async function openPost(page: Page, id: number) {
  await page.goto(`/posts/${id}/edit`);
  await expect(async () => {
    await page.getByRole("button", { name: /^Título/ }).click();
    await expect(field(page, "Título")).toBeFocused({ timeout: 250 });
  }).toPass();
}

// Holds each save back, as a slow connection does.
async function slowSaves(page: Page) {
  const saves: string[] = [];
  await page.route("**/api/posts/*", async (route) => {
    saves.push(route.request().postData() ?? "");
    await new Promise((done) => setTimeout(done, 3000));
    await route.continue();
  });
  return saves;
}

function trail(page: Page) {
  return page.getByRole("navigation", { name: "Ruta" });
}

test("Nueva nota opens the writing page of an empty draft, which stays in the list", async ({
  context,
  page,
}) => {
  await logInBrowser(context, "nueva", "guest");
  await page.goto("/posts");

  await page.getByRole("button", { name: "Nueva nota" }).first().click();

  await expect(page).toHaveURL(/\/posts\/\d+\/edit$/);
  await expect(field(page, "Título")).toHaveValue("");
  await expect(page.getByText("Borrador")).toBeVisible();
  await expect(trail(page)).toHaveText("NotasNueva nota");

  await trail(page).getByRole("link", { name: "Notas" }).click();
  await expect(page).toHaveURL("/posts");
  await expect(page.getByRole("row").nth(1)).toContainText("Sin título");
  await page.getByRole("link", { name: "Sin título" }).click();
  await expect(page).toHaveURL(/\/posts\/\d+\/edit$/);
});

test("what is typed and picked saves itself, silently, and survives a reload", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "autosave", "guest");
  await saveCategory({ name: "Cultura", slug: "cultura" });
  await saveCategory({ name: "Política", slug: "politica" });
  const { id } = await savePost({ authorId: guest.id });
  await openPost(page, id);

  await field(page, "Título").fill("Llueve en Loreto");
  await field(page, "Bajada").fill("Cayeron 80 milímetros.");
  await field(page, "Texto").fill("Primer párrafo.\n\nSegundo párrafo.");
  await expect(page.getByText("16 / 80")).toBeVisible();
  await expect(page.getByText("22 / 200")).toBeVisible();
  await page.getByRole("combobox", { name: "Agregar categoría" }).click();
  await page
    .getByRole("combobox", { name: "Buscar una categoría" })
    .fill("politica");
  await page.getByRole("option", { name: "Política" }).click();
  await expect(page.getByRole("option", { name: "Cultura" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Quitar Política" }),
  ).toBeVisible();
  await expect(page.getByText("1 / 20")).toBeVisible();

  await expect
    .poll(() => saved(id))
    .toEqual({
      title: "Llueve en Loreto",
      summary: "Cayeron 80 milímetros.",
      body: "Primer párrafo.\n\nSegundo párrafo.",
      categories: [{ name: "Política" }],
    });
  await expect(page.getByText(/guard/i)).toHaveCount(0);

  await page.reload();
  await expect(field(page, "Título")).toHaveValue("Llueve en Loreto");
  await expect(field(page, "Bajada")).toHaveValue("Cayeron 80 milímetros.");
  await expect(field(page, "Texto")).toHaveValue(
    "Primer párrafo.\n\nSegundo párrafo.",
  );
  await page.getByRole("button", { name: "Quitar Política" }).click();
  await expect.poll(async () => (await saved(id))?.categories).toEqual([]);
});

test("a pause after a space keeps the space", async ({ context, page }) => {
  const guest = await logInBrowser(context, "espacio", "guest");
  const { id } = await savePost({ authorId: guest.id });
  await openPost(page, id);

  await field(page, "Título").pressSequentially("El gobierno ");
  await expect.poll(async () => (await saved(id))?.title).toBe("El gobierno");
  await field(page, "Título").pressSequentially("anunció");

  await expect(field(page, "Título")).toHaveValue("El gobierno anunció");
  await expect
    .poll(async () => (await saved(id))?.title)
    .toBe("El gobierno anunció");
});

test("leaving by a link saves the last words, and coming back shows them", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "irse", "guest");
  const { id } = await savePost({ authorId: guest.id, title: "Antes" });
  await openPost(page, id);

  await field(page, "Título").fill("Las últimas palabras");
  await trail(page).getByRole("link", { name: "Notas" }).click();
  await expect(page).toHaveURL("/posts");
  await expect
    .poll(async () => (await saved(id))?.title, { timeout: 1500 })
    .toBe("Las últimas palabras");

  await page.goBack();
  await expect(field(page, "Título")).toHaveValue("Las últimas palabras");
});

test("leaving by Back saves the last words", async ({ context, page }) => {
  const guest = await logInBrowser(context, "irse-atras", "guest");
  const { id } = await savePost({ authorId: guest.id, title: "Antes" });
  await page.goto("/posts");
  await page.getByRole("link", { name: "Antes" }).click();
  await expect(page).toHaveURL(`/posts/${id}/edit`);
  await expect(field(page, "Título")).toHaveValue("Antes");

  await field(page, "Título").fill("Las últimas palabras");
  await page.goBack();

  await expect(page).toHaveURL("/posts");
  await expect
    .poll(async () => (await saved(id))?.title, { timeout: 1500 })
    .toBe("Las últimas palabras");
  await expect(
    page.getByRole("link", { name: "Las últimas palabras" }),
  ).toBeVisible();
});

test("leaving while a save is on its way keeps what was typed after it", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "irse-lento", "guest");
  const { id } = await savePost({ authorId: guest.id, title: "Antes" });
  await openPost(page, id);
  const saves = await slowSaves(page);

  await field(page, "Título").fill("Primero");
  await expect.poll(() => saves.length).toBe(1);
  await field(page, "Título").fill("Después");
  await trail(page).getByRole("link", { name: "Notas" }).click();

  // The save on its way takes 3 seconds: leaving doesn't wait for it.
  await expect(page).toHaveURL("/posts", { timeout: 2000 });
  await expect
    .poll(async () => (await saved(id))?.title, { timeout: 10_000 })
    .toBe("Después");
  await expect(page.getByRole("link", { name: "Después" })).toBeVisible();
});

test("opening a post again while its last save is on its way keeps the last words", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "volver-lento", "guest");
  const { id } = await savePost({ authorId: guest.id, title: "Antes" });
  await openPost(page, id);
  await slowSaves(page);

  await field(page, "Título").fill("Las últimas palabras");
  await trail(page).getByRole("link", { name: "Notas" }).click();
  await expect(page).toHaveURL("/posts");
  await page.getByRole("link", { name: "Antes" }).click();
  await expect(page).toHaveURL(`/posts/${id}/edit`);

  await expect(field(page, "Título")).toHaveValue("Las últimas palabras");
  await field(page, "Bajada").fill("Y una bajada");
  await expect
    .poll(() => saved(id), { timeout: 12_000 })
    .toMatchObject({ title: "Las últimas palabras", summary: "Y una bajada" });
});

test("a post changed somewhere else opens with what the database holds", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "otra-parte", "guest");
  const { id } = await savePost({ authorId: guest.id, title: "Antes" });
  await openPost(page, id);
  await field(page, "Título").fill("Desde aquí");
  await expect.poll(async () => (await saved(id))?.title).toBe("Desde aquí");
  await trail(page).getByRole("link", { name: "Notas" }).click();
  await expect(page).toHaveURL("/posts");

  await db.update(posts).set({ title: "Desde otra parte" });
  await page.getByRole("link", { name: /^Desde (aquí|otra parte)$/ }).click();

  await expect(page).toHaveURL(`/posts/${id}/edit`);
  await expect(field(page, "Título")).toHaveValue("Desde otra parte");
  await field(page, "Bajada").fill("Y una bajada");
  await expect
    .poll(() => saved(id))
    .toMatchObject({ title: "Desde otra parte", summary: "Y una bajada" });
});

test("a failed save says so, keeps the text and saves it when it can", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "sin-conexion", "guest");
  const { id } = await savePost({ authorId: guest.id });
  await openPost(page, id);
  await context.setOffline(true);

  await field(page, "Título").fill("Escrito sin conexión");

  await expect(
    page.getByText("No se pudo guardar. Se reintentará.").first(),
  ).toBeVisible();
  await expect(field(page, "Título")).toHaveValue("Escrito sin conexión");

  await context.setOffline(false);
  await expect
    .poll(async () => (await saved(id))?.title)
    .toBe("Escrito sin conexión");
});

test("a save after the session ended says so, keeps the text and saves it after logging in again", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "sesion-terminada", "guest");
  const { id } = await savePost({ authorId: guest.id, title: "Antes" });
  await openPost(page, id);
  const cookies = await context.cookies();
  await context.clearCookies();

  await field(page, "Título").fill("Escrito sin sesión");

  const notice = page.getByText(
    "Su sesión terminó. Entre de nuevo en otra pestaña para guardar la nota.",
  );
  await expect(notice.first()).toBeVisible();
  await expect(field(page, "Título")).toHaveValue("Escrito sin sesión");
  expect((await saved(id))?.title).toBe("Antes");

  await context.addCookies(cookies);
  await expect
    .poll(async () => (await saved(id))?.title)
    .toBe("Escrito sin sesión");
  // Sooner than the notice closes by itself.
  await expect(notice).toHaveCount(0, { timeout: 2000 });
  await expect(field(page, "Título")).toHaveValue("Escrito sin sesión");
});

test("what one person wrote is never saved as another who logs in on the same browser", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "autora", "guest");
  const { id } = await savePost({ authorId: guest.id, title: "Antes" });
  await openPost(page, id);
  const cookies = await context.cookies();
  await logInBrowser(context, "otra-persona", "admin");
  const refused = () =>
    page.waitForResponse(
      (response) =>
        response.url().endsWith(`/api/posts/${id}`) &&
        response.status() === 401,
    );

  const firstTry = refused();
  await field(page, "Título").fill("De la autora");
  await firstTry;
  await expect(
    page.getByText("Su sesión terminó. Entre de nuevo").first(),
  ).toBeVisible();

  // Opened again, the page comes from the other person's session.
  await trail(page).getByRole("link", { name: "Notas" }).click();
  await expect(page).toHaveURL("/posts");
  await page.getByRole("link", { name: "Antes" }).click();
  await expect(page).toHaveURL(`/posts/${id}/edit`);
  await expect(field(page, "Título")).toHaveValue("De la autora");
  await refused();
  expect((await saved(id))?.title).toBe("Antes");

  await context.clearCookies();
  await context.addCookies(cookies);
  await expect.poll(async () => (await saved(id))?.title).toBe("De la autora");
});

test("a save that fails after leaving says so, and is retried on coming back", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "falla-al-salir", "guest");
  const { id } = await savePost({ authorId: guest.id, title: "Antes" });
  await openPost(page, id);
  await page.route("**/api/posts/*", (route) => route.abort());

  await field(page, "Título").fill("Sin llegar");
  await trail(page).getByRole("link", { name: "Notas" }).click();
  await expect(page).toHaveURL("/posts");
  await expect(
    page.getByText("No se pudo guardar. Se reintentará.").first(),
  ).toBeVisible();
  expect((await saved(id))?.title).toBe("Antes");

  await page.unroute("**/api/posts/*");
  await page.goBack();
  await expect(field(page, "Título")).toHaveValue("Sin llegar");
  await expect.poll(async () => (await saved(id))?.title).toBe("Sin llegar");
});

test("a save that fails after leaving is retried on opening the post by its link", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "falla-y-enlace", "guest");
  const { id } = await savePost({ authorId: guest.id, title: "Antes" });
  await openPost(page, id);
  await page.route("**/api/posts/*", (route) => route.abort());
  await field(page, "Título").fill("Sin llegar");
  await trail(page).getByRole("link", { name: "Notas" }).click();
  await expect(page).toHaveURL("/posts");
  await expect(
    page.getByText("No se pudo guardar. Se reintentará.").first(),
  ).toBeVisible();

  await page.unroute("**/api/posts/*");
  await page.getByRole("link", { name: "Antes" }).click();
  await expect(field(page, "Título")).toHaveValue("Sin llegar");
  await expect.poll(async () => (await saved(id))?.title).toBe("Sin llegar");
});

test("undoing a change whose save got no answer saves the undo", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "sin-respuesta", "guest");
  const { id } = await savePost({ authorId: guest.id, title: "Original" });
  await openPost(page, id);
  // The save reaches the server, and its answer gets lost.
  await page.route(
    "**/api/posts/*",
    async (route) => {
      await db.update(posts).set({ title: "Cambiado" });
      await route.abort();
    },
    { times: 1 },
  );

  await field(page, "Título").fill("Cambiado");
  await expect(
    page.getByText("No se pudo guardar. Se reintentará.").first(),
  ).toBeVisible();
  await field(page, "Título").fill("Original");

  expect((await saved(id))?.title).toBe("Cambiado");
  await expect.poll(async () => (await saved(id))?.title).toBe("Original");
});

test("closing or reloading warns only while something is unsaved", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "aviso", "guest");
  const { id } = await savePost({ authorId: guest.id });
  await openPost(page, id);
  const warnings: string[] = [];
  page.on("dialog", async (dialog) => {
    warnings.push(dialog.type());
    await dialog.accept();
  });

  await field(page, "Título").pressSequentially("Sin guardar");
  await page.reload();
  await expect.poll(() => warnings).toEqual(["beforeunload"]);

  await field(page, "Título").pressSequentially("Guardado");
  await expect.poll(async () => (await saved(id))?.title).toMatch(/Guardado$/);
  await page.reload();
  await expect(field(page, "Título")).toHaveValue(/Guardado$/);
  expect(warnings).toEqual(["beforeunload"]);
});

test("a part over its limit says so, and saves once it fits", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "limite", "guest");
  const { id } = await savePost({ authorId: guest.id, title: "Antes" });
  await openPost(page, id);

  await field(page, "Título").fill("a".repeat(81));

  await expect(page.getByText("81 / 80")).toBeVisible();
  await expect(
    page.getByText("El título puede tener hasta 80 caracteres."),
  ).toBeVisible();
  await expect(
    page.getByText("No se pudo guardar. Se reintentará.").first(),
  ).toBeVisible();
  expect((await saved(id))?.title).toBe("Antes");

  await field(page, "Título").press("Backspace");
  await expect(
    page.getByText("El título puede tener hasta 80 caracteres."),
  ).toHaveCount(0);
  await expect.poll(async () => (await saved(id))?.title).toBe("a".repeat(80));
});

test("the panel lists what is missing to publish, and each item leads to its field", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "faltan", "guest");
  await saveCategory({ name: "Cultura", slug: "cultura" });
  const { id } = await savePost({ authorId: guest.id });
  await openPost(page, id);
  const panel = page.getByRole("complementary");
  const items = panel
    .getByRole("list", { name: "Para publicar" })
    .getByRole("button");

  await expect(panel.getByText("Faltan 3")).toBeVisible();
  await expect(items).toHaveText([
    "Título (falta)",
    "Bajada (falta)",
    "Una categoría (falta)",
  ]);

  await items.nth(1).click();
  await expect(field(page, "Bajada")).toBeFocused();
  await items.nth(0).click();
  await expect(field(page, "Título")).toBeFocused();
  await items.nth(2).click();
  const add = page.getByRole("combobox", { name: "Agregar categoría" });
  await expect(add).toBeFocused();

  await field(page, "Título").fill("   ");
  await expect(panel.getByText("Faltan 3")).toBeVisible();
  await field(page, "Título").fill("Llueve");
  await field(page, "Bajada").fill("En Loreto");
  await expect(panel.getByText("Falta 1")).toBeVisible();
  await add.click();
  await page.getByRole("option", { name: "Cultura" }).click();
  await expect(panel.getByText("Lista", { exact: true })).toBeVisible();
});

test("an Administrador creates a category from the picker, and it is picked at once", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "crear-categoria", "admin");
  const { id } = await savePost({ authorId: admin.id });
  await openPost(page, id);

  await page.getByRole("combobox", { name: "Agregar categoría" }).click();
  await page.getByRole("button", { name: "Nueva categoría" }).click();
  const dialog = page.getByRole("dialog", { name: "Nueva categoría" });
  await dialog.getByRole("textbox", { name: "Nombre" }).fill("Turismo");
  await dialog.getByRole("button", { name: "Crear" }).click();

  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Quitar Turismo" }),
  ).toBeVisible();
  await expect
    .poll(async () => (await saved(id))?.categories)
    .toEqual([{ name: "Turismo" }]);
});

test("creating a category keeps what was typed and not saved yet", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "crear-y-escribir", "admin");
  const { id } = await savePost({ authorId: admin.id, summary: "Antes" });
  await openPost(page, id);
  await field(page, "Bajada").fill("Guardada");
  await expect.poll(async () => (await saved(id))?.summary).toBe("Guardada");
  const longTitle = "a".repeat(81);
  await field(page, "Título").fill(longTitle);

  await page.getByRole("combobox", { name: "Agregar categoría" }).click();
  await page.getByRole("button", { name: "Nueva categoría" }).click();
  const dialog = page.getByRole("dialog", { name: "Nueva categoría" });
  await dialog.getByRole("textbox", { name: "Nombre" }).fill("Turismo");
  await dialog.getByRole("button", { name: "Crear" }).click();
  await expect(
    page.getByRole("button", { name: "Quitar Turismo" }),
  ).toBeVisible();

  await expect(field(page, "Título")).toHaveValue(longTitle);
  await expect(field(page, "Bajada")).toHaveValue("Guardada");
  await field(page, "Título").press("End");
  await field(page, "Título").press("Backspace");
  await expect
    .poll(() => saved(id))
    .toMatchObject({
      title: "a".repeat(80),
      summary: "Guardada",
      categories: [{ name: "Turismo" }],
    });
});

test("an Invitado picks only existing categories", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "sin-crear", "guest");
  await saveCategory({ name: "Cultura", slug: "cultura" });
  const { id } = await savePost({ authorId: guest.id });
  await openPost(page, id);

  await page.getByRole("combobox", { name: "Agregar categoría" }).click();

  await expect(page.getByRole("option")).toHaveText(["Cultura"]);
  await expect(
    page.getByRole("button", { name: "Nueva categoría" }),
  ).toHaveCount(0);
});

test("an Invitado gets the 404 on another writer's post, as on one that doesn't exist", async ({
  context,
  page,
}) => {
  await logInBrowser(context, "ajena", "guest");
  const other = await saveTestStaff("otra-autora", "guest");
  const { id } = await savePost({ authorId: other.id, title: "De otra" });

  for (const address of [id, id + 1000, "abc"]) {
    await page.goto(`/posts/${address}/edit`);
    await expect(
      page.getByRole("heading", { name: "Página no encontrada" }),
    ).toBeVisible();
    await expect(page.getByText("De otra")).toHaveCount(0);
  }
});

test("on a phone the panel opens from a bar, and an item closes it and leads to its field", async ({
  context,
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const guest = await logInBrowser(context, "telefono", "guest");
  await saveCategory({ name: "Cultura", slug: "cultura" });
  const { id } = await savePost({ authorId: guest.id });
  await page.goto(`/posts/${id}/edit`);

  await page.getByRole("button", { name: "Sin categorías Faltan 3" }).click();
  const panel = page.getByRole("dialog", { name: "Detalles de la nota" });
  await panel.getByRole("combobox", { name: "Agregar categoría" }).click();
  await page.getByRole("option", { name: "Cultura" }).click();
  await expect(panel.getByText("1 / 20")).toBeVisible();
  await page.keyboard.press("Escape");
  await panel.getByRole("button", { name: "Bajada (falta)" }).click();

  await expect(panel).toHaveCount(0);
  await expect(field(page, "Bajada")).toBeFocused();
  await expect(
    page.getByRole("button", { name: "Cultura Faltan 2" }),
  ).toBeVisible();
});

test("Back shows what was saved, even after opening several other posts", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "volver", "guest");
  const { id } = await savePost({ authorId: guest.id, title: "Antes" });
  for (const title of ["Primera", "Segunda", "Tercera"]) {
    await savePost({ authorId: guest.id, title });
  }
  await openPost(page, id);
  await field(page, "Título").fill("Después");
  await expect.poll(async () => (await saved(id))?.title).toBe("Después");

  for (const title of ["Primera", "Segunda", "Tercera"]) {
    await trail(page).getByRole("link", { name: "Notas" }).click();
    await expect(page).toHaveURL("/posts");
    await page.getByRole("link", { name: title }).click();
    await expect(field(page, "Título")).toHaveValue(title);
  }
  for (const title of ["Segunda", "Primera", "Después"]) {
    await page.goBack();
    await expect(page).toHaveURL("/posts");
    await page.goBack();
    await expect(field(page, "Título")).toHaveValue(title);
  }
  await expect(page).toHaveURL(`/posts/${id}/edit`);
});

test("undoing a change while it is being saved saves the undo", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "deshacer", "guest");
  const { id } = await savePost({ authorId: guest.id, title: "Original" });
  await openPost(page, id);
  const saves = await slowSaves(page);

  await field(page, "Título").fill("Cambiado");
  await expect.poll(() => saves.length).toBe(1);
  await field(page, "Título").fill("Original");

  await expect.poll(async () => (await saved(id))?.title).toBe("Cambiado");
  await expect
    .poll(async () => (await saved(id))?.title, { timeout: 10_000 })
    .toBe("Original");
});

test("creating a category right after typing never brings back the old text", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "crear-rapido", "admin");
  const { id } = await savePost({ authorId: admin.id, summary: "Vieja" });
  await openPost(page, id);
  await field(page, "Bajada").fill("Intermedia");
  await expect.poll(async () => (await saved(id))?.summary).toBe("Intermedia");
  await slowSaves(page);

  await field(page, "Bajada").fill("Nueva");
  await page.getByRole("combobox", { name: "Agregar categoría" }).click();
  await page.getByRole("button", { name: "Nueva categoría" }).click();
  const dialog = page.getByRole("dialog", { name: "Nueva categoría" });
  await dialog.getByRole("textbox", { name: "Nombre" }).fill("Turismo");
  await dialog.getByRole("button", { name: "Crear" }).click();
  await expect(
    page.getByRole("button", { name: "Quitar Turismo" }),
  ).toBeVisible({ timeout: 10_000 });

  await expect
    .poll(() => saved(id), { timeout: 10_000 })
    .toMatchObject({ summary: "Nueva", categories: [{ name: "Turismo" }] });
  await expect(field(page, "Bajada")).toHaveValue("Nueva");
});
