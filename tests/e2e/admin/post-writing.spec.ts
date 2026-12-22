import { expect, test, type Page } from "@playwright/test";

import { db } from "@/lib/db";
import { categories, posts } from "@/lib/db/schema";

import { saveCategory } from "../../helpers/categories";
import { logInBrowser, saveTestStaff } from "../../helpers/logInBrowser";
import { readPost, savePost } from "../../helpers/posts";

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

// Saves the post staff would publish, with nothing missing.
async function saveComplete(
  authorId: string,
  options: Pick<Parameters<typeof savePost>[0], "state" | "published"> = {},
) {
  const cultura = await saveCategory({ name: "Cultura", slug: "cultura" });
  return savePost({
    authorId,
    title: "Llueve en Loreto",
    summary: "Cayeron 80 milímetros.",
    categoryIds: [cultura.id],
    ...options,
  });
}

async function publishedTitles(id: number) {
  return (await readPost(id)).versions.map((version) => version.title);
}

function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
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

test("an Administrador publishes a complete post, then its changes", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "publicar", "admin");
  await saveCategory({ name: "Cultura", slug: "cultura" });
  const { id } = await savePost({ authorId: admin.id });
  await openPost(page, id);
  const publish = button(page, "Publicar");
  const publishChanges = button(page, "Publicar cambios");

  await expect(publish).toBeDisabled();
  await field(page, "Título").fill("Llueve en Loreto");
  await field(page, "Bajada").fill("Cayeron 80 milímetros.");
  await expect(publish).toBeDisabled();
  await page.getByRole("combobox", { name: "Agregar categoría" }).click();
  await page.getByRole("option", { name: "Cultura" }).click();
  await page.keyboard.press("Escape");
  await publish.click();

  await expect(page.getByText("Nota publicada")).toBeVisible();
  await expect(page.getByText("Publicada", { exact: true })).toBeVisible();
  await expect(publishChanges).toBeDisabled();
  await expect(button(page, "Descartar")).toBeDisabled();
  expect(await readPost(id)).toMatchObject({
    slug: "llueve-en-loreto",
    versions: [
      { title: "Llueve en Loreto", summary: "Cayeron 80 milímetros." },
    ],
  });

  await field(page, "Título").fill("Llueve en Añatuya");
  await expect(page.getByText("Con cambios")).toBeVisible();
  expect(await publishedTitles(id)).toEqual(["Llueve en Loreto"]);
  await page.goto("/posts");
  await expect(page.getByRole("row").nth(1)).toContainText("Con cambios");
  await openPost(page, id);

  await publishChanges.click();
  await expect(page.getByText("Cambios publicados")).toBeVisible();
  await expect(page.getByText("Publicada", { exact: true })).toBeVisible();
  await expect(publishChanges).toBeDisabled();
  expect(await publishedTitles(id)).toEqual([
    "Llueve en Loreto",
    "Llueve en Añatuya",
  ]);
  expect((await readPost(id)).slug).toBe("llueve-en-loreto");
});

test("Publicar cambios is off while a published post is missing something", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "incompleta", "admin");
  const { id } = await saveComplete(admin.id, { state: "published" });
  await openPost(page, id);

  await field(page, "Bajada").fill("");

  await expect(page.getByText("Con cambios")).toBeVisible();
  await expect(button(page, "Descartar")).toBeEnabled();
  await expect(button(page, "Publicar cambios")).toBeDisabled();
});

test("Publicar says what is missing when the stored post lost it somewhere else", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "rechazada", "admin");
  const { id } = await saveComplete(admin.id);
  await openPost(page, id);
  await db.update(posts).set({ summary: "" });

  await button(page, "Publicar").click();

  await expect(
    page.getByText("No se puede publicar. Falta: Bajada.").first(),
  ).toBeVisible();
  await expect(page.getByText("Borrador", { exact: true })).toBeVisible();
  expect(await publishedTitles(id)).toEqual([]);
});

test("Publicar waits for what is typed and for a save on its way", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "publicar-lento", "admin");
  const { id } = await saveComplete(admin.id);
  await openPost(page, id);
  const saves = await slowSaves(page);

  await field(page, "Título").fill("Primero");
  await expect.poll(() => saves.length).toBe(1);
  await field(page, "Título").fill("Lo último");
  await button(page, "Publicar").click();

  await expect(button(page, "Espere Publicar")).toBeDisabled();
  await expect(page.getByText("Nota publicada")).toBeVisible({
    timeout: 12_000,
  });
  expect(await publishedTitles(id)).toEqual(["Lo último"]);
});

test("what is typed while a post is being published stays as an unpublished change", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "escribir-al-publicar", "admin");
  const { id } = await saveComplete(admin.id);
  await openPost(page, id);
  const saves = await slowSaves(page);

  await field(page, "Título").fill("Lo último");
  await button(page, "Publicar").click();
  await expect.poll(() => saves.length).toBe(1);
  await field(page, "Título").fill("Lo último, y algo más");
  await field(page, "Bajada").focus();

  await expect(page.getByText("Nota publicada")).toBeVisible({
    timeout: 12_000,
  });
  expect(await publishedTitles(id)).toEqual(["Lo último"]);
  await expect(field(page, "Título")).toHaveValue("Lo último, y algo más");
  await expect(page.getByText("Con cambios")).toBeVisible({ timeout: 12_000 });
  expect(await saved(id)).toMatchObject({ title: "Lo último, y algo más" });
});

test("a double click on Publicar makes one version", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "doble-clic", "admin");
  const { id } = await saveComplete(admin.id);
  await openPost(page, id);

  await button(page, "Publicar").dblclick();

  await expect(page.getByText("Publicada", { exact: true })).toBeVisible();
  expect(await publishedTitles(id)).toEqual(["Llueve en Loreto"]);
});

test("nothing is published when the save before it fails", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "publicar-falla", "admin");
  const { id } = await saveComplete(admin.id);
  await openPost(page, id);
  await page.route("**/api/posts/*", (route) => route.abort());

  await field(page, "Título").fill("Sin llegar");
  await button(page, "Publicar").click();

  await expect(
    page.getByText("No se pudo guardar. Se reintentará.").first(),
  ).toBeVisible();
  await expect(button(page, "Publicar")).toBeEnabled();
  expect(await publishedTitles(id)).toEqual([]);

  await page.unroute("**/api/posts/*");
  await button(page, "Publicar").click();
  await expect(page.getByText("Nota publicada")).toBeVisible();
  expect(await publishedTitles(id)).toEqual(["Sin llegar"]);
});

test("Publicar works after a title over its limit went back to the saved one", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "limite-publicar", "admin");
  const { id } = await saveComplete(admin.id);
  await openPost(page, id);
  const failure = page.getByText("No se pudo guardar. Se reintentará.").first();

  await field(page, "Título").fill("a".repeat(81));
  await expect(failure).toBeVisible();
  await button(page, "Publicar").click();
  await expect(button(page, "Publicar")).toBeEnabled();
  expect(await publishedTitles(id)).toEqual([]);

  await field(page, "Título").fill("Llueve en Loreto");
  await button(page, "Publicar").click();
  await expect(page.getByText("Nota publicada")).toBeVisible();
  expect(await publishedTitles(id)).toEqual(["Llueve en Loreto"]);
});

test("leaving while Publicar waits for a save publishes nothing, and says so", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "publicar-irse", "admin");
  const { id } = await saveComplete(admin.id);
  await openPost(page, id);
  await slowSaves(page);

  await field(page, "Título").fill("Las últimas palabras");
  await button(page, "Publicar").click();
  await trail(page).getByRole("link", { name: "Notas" }).click();
  await expect(page).toHaveURL("/posts", { timeout: 2000 });

  await expect(
    page.getByText("Salió de la nota antes de que terminara.").first(),
  ).toBeVisible();
  expect(await readPost(id)).toMatchObject({
    title: "Las últimas palabras",
    publishedVersionId: null,
  });

  await page.getByRole("link", { name: "Las últimas palabras" }).click();
  await button(page, "Publicar").click();
  await expect(page.getByText("Nota publicada")).toBeVisible();
});

test("leaving once Publicar was sent still publishes, and the list says so", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "publicar-y-salir", "admin");
  const { id } = await saveComplete(admin.id);
  await openPost(page, id);
  const sent = page.waitForRequest((request) => request.method() === "POST");
  await page.route(`**/posts/${id}/edit`, async (route) => {
    if (route.request().method() === "POST") {
      await new Promise((done) => setTimeout(done, 1500));
    }
    await route.continue();
  });

  await button(page, "Publicar").click();
  await sent;
  await trail(page).getByRole("link", { name: "Notas" }).click();
  await expect(page).toHaveURL("/posts");

  await expect(page.getByText("Nota publicada")).toBeVisible();
  await expect(page.getByRole("row").nth(1)).toContainText("Publicada");
  expect(await publishedTitles(id)).toEqual(["Llueve en Loreto"]);
});

test("Descartar brings back what was published, and it stays", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "descartar", "admin");
  const { id } = await saveComplete(admin.id, {
    state: "changes",
    published: { title: "Original", summary: "La publicada" },
  });
  const cine = await saveCategory({ name: "Cine", slug: "cine" });
  await openPost(page, id);
  await expect(page.getByText("Con cambios")).toBeVisible();
  await page.getByRole("combobox", { name: "Agregar categoría" }).click();
  await page.getByRole("option", { name: "Cine" }).click();
  await page.keyboard.press("Escape");
  await expect
    .poll(async () => (await readPost(id)).categoryIds)
    .toContain(cine.id);

  await button(page, "Descartar").click();

  await expect(page.getByText("Cambios descartados")).toBeVisible();
  await expect(field(page, "Título")).toHaveValue("Original");
  await expect(field(page, "Bajada")).toHaveValue("La publicada");
  await expect(page.getByRole("button", { name: "Quitar Cine" })).toHaveCount(
    0,
  );
  await expect(page.getByText("Publicada", { exact: true })).toBeVisible();
  await page.reload();
  await expect(field(page, "Título")).toHaveValue("Original");
  await expect(page.getByText("Publicada", { exact: true })).toBeVisible();
});

for (const { when, travels } of [
  { when: "on its way", travels: true },
  { when: "typed and not sent yet", travels: false },
]) {
  test(`a save ${when} never undoes Descartar`, async ({ context, page }) => {
    const admin = await logInBrowser(context, "descartar-antes", "admin");
    const { id } = await saveComplete(admin.id, {
      state: "changes",
      published: { title: "Original" },
    });
    await openPost(page, id);
    const saves = await slowSaves(page);
    const landed = page.waitForResponse("**/api/posts/*");

    await field(page, "Título").fill("Lo descartado");
    if (travels) await expect.poll(() => saves.length).toBe(1);
    await button(page, "Descartar").click();

    await landed;
    await expect(page.getByText("Cambios descartados")).toBeVisible();
    expect(await readPost(id)).toMatchObject({
      title: "Original",
      hasChanges: false,
    });
    await expect(field(page, "Título")).toHaveValue("Original");
  });
}

test("what is typed while Descartar waits is discarded too", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "descartar-lento", "admin");
  const { id } = await saveComplete(admin.id, {
    state: "changes",
    published: { title: "Original" },
  });
  await openPost(page, id);
  const saves = await slowSaves(page);

  await field(page, "Título").fill("En camino");
  await expect.poll(() => saves.length).toBe(1);
  await field(page, "Título").fill("Esperando");
  await button(page, "Descartar").click();
  await field(page, "Título").fill("Escrito mientras descarta");
  await field(page, "Bajada").focus();

  await expect(page.getByText("Cambios descartados")).toBeVisible({
    timeout: 12_000,
  });
  await expect(field(page, "Título")).toHaveValue("Original");
  // Whatever was still waiting to be saved has gone by now.
  await expect.poll(() => saves.length).toBe(3);
  await page.waitForResponse("**/api/posts/*");
  expect(await readPost(id)).toMatchObject({
    title: "Original",
    hasChanges: false,
  });
  await expect(field(page, "Título")).toHaveValue("Original");
});

test("a Descartar that fails keeps what was typed", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "descartar-falla", "admin");
  const { id } = await saveComplete(admin.id, {
    state: "changes",
    published: { title: "Original" },
  });
  await openPost(page, id);
  await page.route(`**/posts/${id}/edit`, (route) => route.abort());

  await field(page, "Título").fill("Lo que escribí");
  await button(page, "Descartar").click();

  await expect(
    page
      .getByText("No se pudo completar el pedido. Inténtelo de nuevo.")
      .first(),
  ).toBeVisible();
  await expect(field(page, "Título")).toHaveValue("Lo que escribí");
  expect((await saved(id))?.title).toBe("Lo que escribí");
});

test("Despublicar makes the post a draft again, with its text", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "despublicar", "admin");
  const { id } = await saveComplete(admin.id, {
    state: "changes",
    published: { title: "Original" },
  });
  await openPost(page, id);

  await button(page, "Más acciones").focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("menuitem", { name: "Ver en el sitio" }),
  ).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(
    page.getByRole("menuitem", { name: "Despublicar" }),
  ).toBeFocused();
  await page.route(`**/posts/${id}/edit`, async (route) => {
    await new Promise((done) => setTimeout(done, 1000));
    await route.continue();
  });
  await page.keyboard.press("Enter");
  await expect(button(page, "Más acciones")).toBeDisabled();
  await expect(button(page, "Más acciones")).toBeFocused();

  await expect(page.getByText("Nota despublicada")).toBeVisible();
  await expect(page.getByText("Borrador", { exact: true })).toBeVisible();
  await expect(button(page, "Publicar")).toBeEnabled();
  await expect(field(page, "Título")).toHaveValue("Llueve en Loreto");
  expect((await readPost(id)).publishedVersionId).toBeNull();
});

test("on a phone Descartar is in the menu", async ({ context, page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const admin = await logInBrowser(context, "descartar-telefono", "admin");
  const { id } = await saveComplete(admin.id, {
    state: "changes",
    published: { title: "Original" },
  });
  await page.goto(`/posts/${id}/edit`);
  await expect(button(page, "Descartar")).toHaveCount(0);

  await button(page, "Más acciones").click();
  await expect(page.getByRole("menuitem")).toHaveText([
    "Ver en el sitio",
    "Descartar",
    "Despublicar",
    "Eliminar",
  ]);
  await page.getByRole("menuitem", { name: "Descartar" }).click();

  await expect(field(page, "Título")).toHaveValue("Original");
});

test("an Invitado writes on their draft and their published post, with no publishing buttons", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "sin-publicar", "guest");
  const { id } = await saveComplete(guest.id, { state: "published" });
  const draft = await savePost({ authorId: guest.id, title: "Mi borrador" });
  const actions = page.getByRole("button", {
    name: /^(Publicar|Descartar|Despublicar|Enviar a revisión)/,
  });

  await openPost(page, draft.id);
  await expect(page.getByText("Borrador", { exact: true })).toBeVisible();
  await expect(actions).toHaveText([]);
  await button(page, "Más acciones").click();
  await expect(page.getByRole("menuitem")).toHaveText(["Eliminar"]);

  await openPost(page, id);
  await field(page, "Título").fill("Una corrección");
  await expect(page.getByText("Con cambios")).toBeVisible();
  await expect(actions).toHaveText([]);
  await button(page, "Más acciones").click();
  const onSite = page.getByRole("menuitem");
  await expect(onSite).toHaveText(["Ver en el sitio"]);
  await expect(onSite).toHaveAttribute("href", /\/post\/llueve-en-loreto-\d+$/);
  expect(await publishedTitles(id)).toEqual(["Llueve en Loreto"]);
});

test("Publicar after the session ended goes to the login, with no error shown", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "publicar-sin-sesion", "admin");
  const { id } = await saveComplete(admin.id);
  await openPost(page, id);
  // Kept outside the page, which the login replaces.
  const told: string[] = [];
  await page.exposeFunction("told", (text: string) => told.push(text));
  await page.evaluate(() => {
    const { told } = window as unknown as { told: (text: string) => void };
    new MutationObserver(() => {
      const text = document.body.innerText;
      if (text.includes("No se pudo")) told(text);
    }).observe(document.body, { childList: true, subtree: true });
  });
  await context.clearCookies();

  await button(page, "Publicar").click();

  await expect(page).toHaveURL("/login");
  await expect(page.getByRole("textbox")).toBeVisible();
  expect(told).toEqual([]);
  expect(await publishedTitles(id)).toEqual([]);
});

test("a Publicar that gets no answer never stops the saves typed after it", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "publicar-colgado", "admin");
  const { id } = await saveComplete(admin.id);
  await page.clock.install();
  await openPost(page, id);
  const sent = page.waitForRequest((request) => request.method() === "POST");
  await page.route(`**/posts/${id}/edit`, () => undefined);

  await button(page, "Publicar").click();
  await sent;
  await field(page, "Título").fill("Escrito después");
  await field(page, "Bajada").focus();
  await page.clock.fastForward(30_000);

  await expect(
    page
      .getByText("No se pudo completar el pedido. Inténtelo de nuevo.")
      .first(),
  ).toBeVisible();
  await expect
    .poll(async () => (await saved(id))?.title)
    .toBe("Escrito después");
  await expect(button(page, "Publicar")).toBeEnabled();
});

test("the ··· menu left open is closed on coming back", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "menu-abierto", "admin");
  const { id } = await saveComplete(admin.id, { state: "published" });
  await page.goto(`/posts/${id}`);
  await page.getByRole("link", { name: "Editar nota" }).click();
  await expect(page).toHaveURL(`/posts/${id}/edit`);
  await button(page, "Más acciones").click();
  await expect(page.getByRole("menu")).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(`/posts/${id}`);
  await page.goForward();

  await expect(page).toHaveURL(`/posts/${id}/edit`);
  await expect(button(page, "Más acciones")).toBeVisible();
  await expect(page.getByRole("menu")).toHaveCount(0);
});

test("Publicar stays off until the page shows the post published, and keeps the focus", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "publicar-teclado", "admin");
  const { id } = await saveComplete(admin.id);
  await openPost(page, id);
  const seen: string[] = [];
  await page.exposeFunction("saw", (look: string) => seen.push(look));
  await page.evaluate(() => {
    const { saw } = window as unknown as { saw: (look: string) => void };
    new MutationObserver(() => {
      for (const shown of document.querySelectorAll("button")) {
        if (!shown.textContent.startsWith("Publicar")) continue;
        const isOff = shown.disabled || shown.ariaDisabled === "true";
        saw(`${shown.textContent} ${isOff ? "off" : "on"}`);
      }
    }).observe(document.body, {
      attributes: true,
      childList: true,
      subtree: true,
    });
  });

  await button(page, "Publicar").focus();
  await page.keyboard.press("Enter");

  await expect(page.getByText("Nota publicada")).toBeVisible();
  await expect(button(page, "Publicar cambios")).toBeDisabled();
  await expect(button(page, "Publicar cambios")).toBeFocused();
  // On only before the press.
  expect(seen.slice(seen.indexOf("Publicar off"))).not.toContain("Publicar on");
});

test("Publicar cambios answers right after typing, before anything is saved", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "publicar-enseguida", "admin");
  const { id } = await saveComplete(admin.id, { state: "published" });
  await openPost(page, id);

  await field(page, "Título").fill("Corregida");
  await button(page, "Publicar cambios").click({ timeout: 1000 });

  await expect(page.getByText("Cambios publicados")).toBeVisible();
  await expect(page.getByText("Publicada", { exact: true })).toBeVisible();
  await expect(button(page, "Publicar cambios")).toBeDisabled();
  expect(await publishedTitles(id)).toEqual(["Llueve en Loreto", "Corregida"]);
});

test("Publicar cambios and Descartar stay on from the first letter until the page says Con cambios", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "botones-listos", "admin");
  const { id } = await saveComplete(admin.id, { state: "published" });
  await openPost(page, id);
  const landed = page.waitForResponse("**/api/posts/*");
  // The page that comes after the save, held back.
  await page.route(`**/posts/${id}/edit*`, async (route) => {
    await new Promise((done) => setTimeout(done, 1500));
    await route.continue();
  });

  await field(page, "Título").fill("Corregida");
  await field(page, "Bajada").focus();
  await landed;

  await expect(button(page, "Publicar cambios")).toBeEnabled({ timeout: 500 });
  await expect(button(page, "Descartar")).toBeEnabled({ timeout: 500 });
  await expect(page.getByText("Publicada", { exact: true })).toBeVisible();
  await expect(page.getByText("Con cambios")).toBeVisible();
  await expect(button(page, "Publicar cambios")).toBeEnabled();
});

for (const name of ["Publicar cambios", "Descartar"]) {
  test(`${name} ends well when what was typed changes nothing`, async ({
    context,
    page,
  }) => {
    const admin = await logInBrowser(context, "sin-diferencia", "admin");
    const { id } = await saveComplete(admin.id, { state: "published" });
    await openPost(page, id);

    // The save drops the spaces at the end.
    await field(page, "Título").fill("Llueve en Loreto  ");
    await button(page, name).click({ timeout: 1000 });

    await expect(
      page.getByText(/^Cambios (publicados|descartados)$/),
    ).toBeVisible();
    await expect(page.getByText("Publicada", { exact: true })).toBeVisible();
    await expect(button(page, name)).toBeDisabled();
    expect(await publishedTitles(id)).toEqual(["Llueve en Loreto"]);
  });
}

// Eliminar, up to the list it leads to.
async function sendToTrash(page: Page) {
  await button(page, "Más acciones").click();
  await page.getByRole("menuitem", { name: "Eliminar" }).click();
}

test("Eliminar keeps what was typed right before it, on its way and not sent yet", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "eliminar-escribiendo", "admin");
  const { id } = await saveComplete(admin.id);
  await openPost(page, id);
  const saves = await slowSaves(page);

  await field(page, "Título").fill("Primero");
  await expect.poll(() => saves.length).toBe(1);
  await field(page, "Título").fill("Lo último");
  await sendToTrash(page);

  await expect(page).toHaveURL("/posts", { timeout: 12_000 });
  await expect(page.getByText("Nota enviada a la Papelera")).toBeVisible();
  await expect(page.getByText(/no existe|No se pudo/)).toHaveCount(0);
  expect((await saved(id))?.title).toBe("Lo último");
  await button(page, "Deshacer").click();
  await page.getByRole("link", { name: "Lo último" }).click();
  await expect(field(page, "Título")).toHaveValue("Lo último");
});

test("what is typed while a post is being deleted says nothing, and is saved after Deshacer", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "eliminar-tarde", "admin");
  const { id } = await saveComplete(admin.id);
  await openPost(page, id);
  const refused = page.waitForResponse(
    (response) =>
      response.url().endsWith(`/api/posts/${id}`) && response.status() === 404,
  );
  const sent = page.waitForRequest((request) => request.method() === "POST");
  await page.route(`**/posts/${id}/edit`, async (route) => {
    if (route.request().method() === "POST") {
      await new Promise((done) => setTimeout(done, 1500));
    }
    await route.continue();
  });

  await sendToTrash(page);
  await sent;
  await field(page, "Título").fill("Escrito tarde");
  await refused;

  await expect(page).toHaveURL("/posts");
  await expect(page.getByText("Nota enviada a la Papelera")).toBeVisible();
  await expect(page.getByText(/no existe|No se pudo/)).toHaveCount(0);
  await button(page, "Deshacer").click();
  await expect(page.getByText("Nota recuperada")).toBeVisible();
  await page.getByRole("link", { name: "Llueve en Loreto" }).click();
  await expect(field(page, "Título")).toHaveValue("Escrito tarde");
  await expect.poll(async () => (await saved(id))?.title).toBe("Escrito tarde");
});

test("a save that fails keeps the post out of the Papelera, and its text", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "eliminar-falla", "admin");
  const { id } = await saveComplete(admin.id);
  await openPost(page, id);
  await page.route("**/api/posts/*", (route) => route.abort());

  await field(page, "Título").fill("Sin llegar");
  await sendToTrash(page);

  await expect(
    page.getByText("No se pudo guardar. Se reintentará.").first(),
  ).toBeVisible();
  await expect(button(page, "Más acciones")).toBeEnabled();
  await expect(page).toHaveURL(`/posts/${id}/edit`);
  await expect(field(page, "Título")).toHaveValue("Sin llegar");
  expect((await readPost(id)).trashedAt).toBeNull();
});

test("a title over its limit doesn't stop Eliminar, and Deshacer still finds it", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "eliminar-limite", "admin");
  const { id } = await saveComplete(admin.id);
  await openPost(page, id);

  await field(page, "Título").fill("a".repeat(81));
  await sendToTrash(page);

  await expect(page).toHaveURL("/posts");
  await expect(page.getByText("Nota enviada a la Papelera")).toBeVisible();
  await expect(page.getByText(/No se pudo guardar/)).toHaveCount(0);
  await button(page, "Deshacer").click();
  await page.getByRole("link", { name: "Llueve en Loreto" }).click();
  await expect(field(page, "Título")).toHaveValue("a".repeat(81));
});

test("leaving once Eliminar was sent stays on the page chosen, with Deshacer", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "eliminar-y-salir", "admin");
  const { id } = await saveComplete(admin.id);
  await openPost(page, id);
  const sent = page.waitForRequest((request) => request.method() === "POST");
  let sendAction = () => {};
  const hasLeft = new Promise<void>((resolve) => {
    sendAction = resolve;
  });
  await page.route(`**/posts/${id}/edit`, async (route) => {
    if (route.request().method() === "POST") await hasLeft;
    await route.continue();
  });

  await sendToTrash(page);
  await sent;
  await page
    .getByRole("navigation", { name: "Menú" })
    .getByRole("link", { name: "Categorías" })
    .click();
  await expect(page).toHaveURL("/categories");
  sendAction();

  await expect(page.getByText("Nota enviada a la Papelera")).toBeVisible();
  await expect(page).toHaveURL("/categories");
  await button(page, "Deshacer").click();
  await expect(page.getByText("Nota recuperada")).toBeVisible();
  expect((await readPost(id)).trashedAt).toBeNull();
});

test("a save that fails after Deshacer says so again", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "deshacer-y-fallar", "admin");
  const { id } = await saveComplete(admin.id);
  await openPost(page, id);

  await sendToTrash(page);
  await expect(page).toHaveURL("/posts");
  await button(page, "Deshacer").click();
  await expect(page.getByText("Nota recuperada")).toBeVisible();
  await page.getByRole("link", { name: "Llueve en Loreto" }).click();
  await expect(page).toHaveURL(`/posts/${id}/edit`);
  await page.route("**/api/posts/*", (route) => route.abort());
  await field(page, "Título").fill("Sin llegar");
  await field(page, "Bajada").focus();

  await expect(
    page.getByText("No se pudo guardar. Se reintentará.").first(),
  ).toBeVisible();
});

test("an Eliminar that answers after its limit still leads to the list, with Deshacer", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "eliminar-lento", "admin");
  const { id } = await saveComplete(admin.id);
  await page.clock.install();
  await openPost(page, id);
  const sent = page.waitForRequest((request) => request.method() === "POST");
  let answer = () => {};
  const isSlow = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route(`**/posts/${id}/edit`, async (route) => {
    if (route.request().method() === "POST") await isSlow;
    await route.continue();
  });

  await sendToTrash(page);
  await sent;
  await page.clock.fastForward(30_000);
  await expect(
    page.getByText("No se pudo completar el pedido.").first(),
  ).toBeVisible();
  answer();

  await expect(page).toHaveURL("/posts");
  await expect(page.getByText("Nota enviada a la Papelera")).toBeVisible();
  await expect(button(page, "Deshacer")).toBeVisible();
});

test("a save from a tab left open on a deleted post says it no longer exists", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "segunda-copia", "admin");
  const { id } = await saveComplete(admin.id);
  await openPost(page, id);
  await db.update(posts).set({ trashedAt: new Date() });

  await field(page, "Título").fill("Tarde");
  await field(page, "Bajada").focus();

  await expect(page.getByText("La nota ya no existe.").first()).toBeVisible();
  expect((await saved(id))?.title).toBe("Llueve en Loreto");
});
