import { readFile } from "node:fs/promises";
import path from "node:path";

import {
  expect,
  test,
  type BrowserContext,
  type Locator,
  type Page,
} from "@playwright/test";
import { eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { categories, images, posts } from "@/lib/db/schema";
import { sharp } from "@/lib/sharp";
import type { PostBody } from "@/lib/validation/postBody";
import { mediaDir } from "@/utils/mediaDir";

import { saveCategory } from "../../helpers/categories";
import {
  holdActions,
  holdRequests,
  holdSaves,
} from "../../helpers/holdRequests";
import {
  middleOf,
  photo,
  saveImage,
  sidewaysPhoto,
} from "../../helpers/images";
import { logInBrowser, saveTestStaff } from "../../helpers/logInBrowser";
import { photoBody, readPost, savePost, textBody } from "../../helpers/posts";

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

// Saves the post staff would publish, with nothing missing.
async function saveComplete(
  authorId: string,
  options: Pick<
    Parameters<typeof savePost>[0],
    "state" | "published" | "body"
  > = {},
) {
  const cultura = await saveCategory({ name: "Cultura", slug: "cultura" });
  return savePost({
    authorId,
    title: "Llueve en Loreto",
    summary: "Cayeron 80 milímetros.",
    coverImageId: (await saveImage()).id,
    categoryIds: [cultura.id],
    ...options,
  });
}

async function publishedTitles(id: number) {
  return (await readPost(id)).versions.map((version) => version.title);
}

function button(page: Page | Locator, name: string) {
  return page.getByRole("button", { name, exact: true });
}

// The cover's, or the one of the photos in the text.
function photoWindow(page: Page) {
  return page.getByRole("dialog", { name: /^Foto( de portada)?$/ });
}

async function jpeg(name: string, size: Parameters<typeof photo>[0] = {}) {
  const buffer = await photo(size).jpeg().toBuffer();
  return { name, mimeType: "image/jpeg", buffer };
}

// What a screen reader hears of the photo picked.
function photoNotice(page: Page) {
  return photoWindow(page).getByRole("status").first();
}

type PickedFile = Awaited<ReturnType<typeof jpeg>>;

async function pickFile(page: Page, name: string, file: PickedFile) {
  const chooser = page.waitForEvent("filechooser");
  await photoWindow(page).getByRole("button", { name }).click();
  await (await chooser).setFiles(file);
}

async function addCover(page: Page, alt: string) {
  await button(page, "Agregar foto de portada").click();
  await pickFile(page, "Elegir archivo", await jpeg("plaza.jpg"));
  await field(page, "Descripción").fill(alt);
  await button(page, "Guardar").click();
  // The first upload also waits for the dev server to build its route.
  await expect(page.getByRole("img", { name: alt })).toBeVisible({
    timeout: 15_000,
  });
}

async function savedCover(id: number) {
  const post = await db.query.posts.findFirst({
    columns: { caption: true },
    where: { id },
    with: { cover: { columns: { alt: true, width: true, height: true } } },
  });
  return post!;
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
  await field(page, "Texto").click();
  await page.keyboard.type("Primer párrafo.");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Segundo párrafo.");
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
      body: textBody("Primer párrafo.", "Segundo párrafo."),
      categories: [{ name: "Política" }],
    });
  await expect(page.getByText(/guard/i)).toHaveCount(0);

  await page.reload();
  await expect(field(page, "Título")).toHaveValue("Llueve en Loreto");
  await expect(field(page, "Bajada")).toHaveValue("Cayeron 80 milímetros.");
  await expect(field(page, "Texto").getByRole("paragraph")).toHaveText([
    "Primer párrafo.",
    "Segundo párrafo.",
  ]);
  await page.getByRole("button", { name: "Quitar Política" }).click();
  await expect(
    page.getByRole("combobox", { name: "Agregar categoría" }),
  ).toBeFocused();
  await expect.poll(async () => (await saved(id))?.categories).toEqual([]);
});

test("while the page starts it shows what is saved, and nothing can be typed over it", async ({
  context,
  page,
}) => {
  const staff = await logInBrowser(context, "al-abrir", "guest");
  const { id } = await savePost({
    authorId: staff.id,
    title: "Hola",
    summary: "Cayeron 80 milímetros.",
    caption: "La plaza",
    body: textBody("Llovió toda la noche.", "Hoy sale el sol."),
  });
  let startPage = () => {};
  const pageStarts = new Promise<void>((resolve) => {
    startPage = resolve;
  });
  await page.route("**/_next/static/**/*.js", async (route) => {
    await pageStarts;
    await route.continue();
  });
  await page.goto(`/posts/${id}/edit`, { waitUntil: "commit" });
  const title = field(page, "Título");
  const summary = field(page, "Bajada");

  await expect(title).toHaveValue("Hola");
  await expect(summary).toHaveValue("Cayeron 80 milímetros.");
  await expect(field(page, "Epígrafe")).toHaveValue("La plaza");
  await expect(page.getByText("Hoy sale el sol.")).toBeVisible();
  await expect(button(page, "Agregar foto de portada")).toBeDisabled();
  await expect(
    page.getByRole("combobox", { name: "Agregar categoría" }),
  ).toBeDisabled();
  await title.focus();
  await page.keyboard.type("XYZ");
  await summary.focus();
  await page.keyboard.type("XYZ");
  await expect(field(page, "Texto")).toHaveCount(0);
  startPage();

  await expect(title).toBeEnabled();
  await expect(title).toHaveValue("Hola");
  await title.fill("Hola y chau");
  await expect(field(page, "Texto")).toHaveText(
    "Llovió toda la noche.Hoy sale el sol.",
  );
  await expect
    .poll(() => saved(id))
    .toMatchObject({
      title: "Hola y chau",
      summary: "Cayeron 80 milímetros.",
    });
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
  const saves = await holdSaves(page);

  await field(page, "Título").fill("Primero");
  await expect.poll(saves.sent).toBe(1);
  await field(page, "Título").fill("Después");
  await trail(page).getByRole("link", { name: "Notas" }).click();

  await expect(page).toHaveURL("/posts");
  saves.answer();
  await expect.poll(async () => (await saved(id))?.title).toBe("Después");
  await expect(page.getByRole("link", { name: "Después" })).toBeVisible();
});

test("opening a post again while its last save is on its way keeps the last words", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "volver-lento", "guest");
  const { id } = await savePost({ authorId: guest.id, title: "Antes" });
  await openPost(page, id);
  const saves = await holdSaves(page);

  await field(page, "Título").fill("Las últimas palabras");
  await trail(page).getByRole("link", { name: "Notas" }).click();
  await expect(page).toHaveURL("/posts");
  await page.getByRole("link", { name: "Antes" }).click();
  await expect(page).toHaveURL(`/posts/${id}/edit`);

  await expect(field(page, "Título")).toHaveValue("Las últimas palabras");
  saves.answer();
  await field(page, "Bajada").fill("Y una bajada");
  await expect
    .poll(() => saved(id))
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

test("what one person wrote is neither saved as another who logs in on the same browser, nor shown to them", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "autora", "guest");
  const { id } = await savePost({ authorId: guest.id, title: "Antes" });
  await openPost(page, id);
  await logInBrowser(context, "otra-persona", "admin");
  const refused = page.waitForResponse(
    (response) =>
      response.url().endsWith(`/api/posts/${id}`) && response.status() === 401,
  );

  await field(page, "Título").fill("De la autora");
  await refused;
  await expect(
    page.getByText("Su sesión terminó. Entre de nuevo").first(),
  ).toBeVisible();

  // Opened again, the page comes from the other person's session.
  await trail(page).getByRole("link", { name: "Notas" }).click();
  await expect(page).toHaveURL("/posts");
  await page.getByRole("link", { name: "Antes" }).click();
  await expect(page).toHaveURL(`/posts/${id}/edit`);
  await expect(field(page, "Título")).toHaveValue("Antes");
  await field(page, "Bajada").fill("De la otra persona");
  await expect
    .poll(() => saved(id))
    .toMatchObject({ title: "Antes", summary: "De la otra persona" });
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

  await expect(field(page, "Título")).toBeEnabled();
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
    page.getByText("No se guardó: corrija los errores de la nota.").first(),
  ).toBeVisible();
  expect((await saved(id))?.title).toBe("Antes");

  await field(page, "Título").press("Backspace");
  await expect(
    page.getByText("El título puede tener hasta 80 caracteres."),
  ).toHaveCount(0);
  await expect.poll(async () => (await saved(id))?.title).toBe("a".repeat(80));
});

test("a part over its limit is not ready to publish, until it fits", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "limite-publicada", "admin");
  const { id } = await saveComplete(admin.id, { state: "published" });
  await openPost(page, id);
  const panel = page.getByRole("list", { name: "Para publicar" });
  // The bar a phone has says the same.
  const panelSide = page.getByRole("complementary");
  const publish = button(page, "Publicar cambios");
  const failure = page.getByText(
    "No se guardó: corrija los errores de la nota.",
  );

  for (const [name, limit] of [
    ["Título", 80],
    ["Bajada", 200],
  ] as const) {
    await field(page, name).fill("a".repeat(limit + 1));

    await expect(
      panel.getByRole("button", { name: `${name} (falta)` }),
    ).toBeVisible();
    await expect(panelSide.getByText("Falta 1")).toBeVisible();
    await expect(publish).toBeDisabled();
    await expect(failure.first()).toBeVisible();

    await field(page, name).fill("a".repeat(limit));

    await expect(
      panel.getByRole("button", { name: `${name} (listo)` }),
    ).toBeVisible();
    await expect(panelSide.getByText("Lista", { exact: true })).toBeVisible();
    await expect(publish).toBeEnabled();
    await expect(failure).toHaveCount(0);
  }

  // The panel has no line for it.
  await field(page, "Epígrafe").fill("a".repeat(301));
  await expect(failure.first()).toBeVisible();
  await expect(publish).toBeDisabled();

  await field(page, "Epígrafe").fill("La plaza");
  await expect(publish).toBeEnabled();
  await expect(failure).toHaveCount(0);
  await publish.click();
  await expect(page.getByText("Cambios publicados")).toBeVisible();
  expect(await publishedTitles(id)).toHaveLength(2);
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

  await expect(panel.getByText("Faltan 4")).toBeVisible();
  await expect(items).toHaveText([
    "Título (falta)",
    "Bajada (falta)",
    "Una categoría (falta)",
    "Foto de portada (falta)",
    "Fotos y citas del texto completas (listo)",
  ]);

  await items.nth(1).click();
  await expect(field(page, "Bajada")).toBeFocused();
  await items.nth(0).click();
  await expect(field(page, "Título")).toBeFocused();
  await items.nth(2).click();
  const add = page.getByRole("combobox", { name: "Agregar categoría" });
  await expect(add).toBeFocused();
  await items.nth(3).click();
  await expect(button(page, "Agregar foto de portada")).toBeFocused();

  await field(page, "Título").fill("   ");
  await expect(panel.getByText("Faltan 4")).toBeVisible();
  await field(page, "Título").fill("Llueve");
  await field(page, "Bajada").fill("En Loreto");
  await expect(panel.getByText("Faltan 2")).toBeVisible();
  await add.click();
  await page.getByRole("option", { name: "Cultura" }).click();
  await page.keyboard.press("Escape");
  await expect(panel.getByText("Falta 1")).toBeVisible();
  await addCover(page, "La plaza");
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

  await page.getByRole("button", { name: "Sin categorías Faltan 4" }).click();
  const panel = page.getByRole("dialog", { name: "Detalles de la nota" });
  await panel.getByRole("combobox", { name: "Agregar categoría" }).click();
  await page.getByRole("option", { name: "Cultura" }).click();
  await expect(panel.getByText("1 / 20")).toBeVisible();
  await page.keyboard.press("Escape");
  await panel.getByRole("button", { name: "Bajada (falta)" }).click();

  await expect(panel).toHaveCount(0);
  await expect(field(page, "Bajada")).toBeFocused();
  await expect(
    page.getByRole("button", { name: "Cultura Faltan 3" }),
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
  const saves = await holdSaves(page);

  await field(page, "Título").fill("Cambiado");
  await expect.poll(saves.sent).toBe(1);
  await field(page, "Título").fill("Original");
  saves.answer();

  await expect.poll(saves.sent).toBe(2);
  await expect.poll(async () => (await saved(id))?.title).toBe("Original");
});

test("while a save gets no answer, only one more waits, with the latest text", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "una-en-espera", "guest");
  const { id } = await savePost({ authorId: guest.id, title: "Antes" });
  await page.clock.install();
  await openPost(page, id);
  const saves = await holdSaves(page);

  for (const title of ["Uno", "Dos", "Tres", "Cuatro"]) {
    await field(page, "Título").fill(title);
    await page.clock.runFor(2000);
  }
  await expect.poll(saves.sent).toBe(1);
  saves.answer();

  await expect.poll(async () => (await saved(id))?.title).toBe("Cuatro");
  await page.clock.runFor(2000);
  expect(saves.sent()).toBe(2);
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
  const saves = await holdSaves(page);

  await field(page, "Bajada").fill("Nueva");
  await page.getByRole("combobox", { name: "Agregar categoría" }).click();
  await page.getByRole("button", { name: "Nueva categoría" }).click();
  const dialog = page.getByRole("dialog", { name: "Nueva categoría" });
  await dialog.getByRole("textbox", { name: "Nombre" }).fill("Turismo");
  await dialog.getByRole("button", { name: "Crear" }).click();
  await expect(
    page.getByRole("button", { name: "Quitar Turismo" }),
  ).toBeVisible();
  saves.answer();

  await expect
    .poll(() => saved(id))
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
  await expect(publish).toBeDisabled();
  await addCover(page, "La plaza bajo el agua");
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
  const saves = await holdSaves(page);

  await field(page, "Título").fill("Primero");
  await expect.poll(saves.sent).toBe(1);
  await field(page, "Título").fill("Lo último");
  await button(page, "Publicar").click();

  await expect(button(page, "Espere Publicar")).toBeDisabled();
  saves.answer();
  await expect(page.getByText("Nota publicada")).toBeVisible();
  expect(await publishedTitles(id)).toEqual(["Lo último"]);
});

test("what is typed while a post is being published stays as an unpublished change", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "escribir-al-publicar", "admin");
  const { id } = await saveComplete(admin.id);
  await openPost(page, id);
  const saves = await holdSaves(page);

  await field(page, "Título").fill("Lo último");
  await button(page, "Publicar").click();
  await expect.poll(saves.sent).toBe(1);
  await field(page, "Título").fill("Lo último, y algo más");
  await field(page, "Bajada").focus();
  saves.answer();

  await expect(page.getByText("Nota publicada")).toBeVisible();
  expect(await publishedTitles(id)).toEqual(["Lo último"]);
  await expect(field(page, "Título")).toHaveValue("Lo último, y algo más");
  await expect(page.getByText("Con cambios")).toBeVisible();
  expect(await saved(id)).toMatchObject({ title: "Lo último, y algo más" });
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
  const failure = page.getByText(
    "No se guardó: corrija los errores de la nota.",
  );

  await field(page, "Título").fill("a".repeat(81));
  await expect(failure.first()).toBeVisible();
  await expect(button(page, "Publicar")).toBeDisabled();
  expect(await publishedTitles(id)).toEqual([]);

  await field(page, "Título").fill("Llueve en Loreto");
  await button(page, "Publicar").click();
  await expect(page.getByText("Nota publicada")).toBeVisible();
  expect(await publishedTitles(id)).toEqual(["Llueve en Loreto"]);
});

test("Publicar on a post brought back from the Papelera first saves what is on screen", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "publicar-recuperada", "admin");
  const { id } = await saveComplete(admin.id);
  await openPost(page, id);
  // Eliminar and then Deshacer, in another tab.
  await db.update(posts).set({ trashedAt: new Date() });
  await field(page, "Título").fill("Lo nuevo");
  await field(page, "Bajada").focus();
  await expect(page.getByText("La nota ya no existe.").first()).toBeVisible();
  await db.update(posts).set({ trashedAt: null });

  await button(page, "Publicar").click();

  await expect(page.getByText("Nota publicada")).toBeVisible();
  expect(await publishedTitles(id)).toEqual(["Lo nuevo"]);
});

test("leaving while Publicar waits for a save publishes nothing, and says so", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "publicar-irse", "admin");
  const { id } = await saveComplete(admin.id);
  await openPost(page, id);
  const saves = await holdSaves(page);

  await field(page, "Título").fill("Las últimas palabras");
  await button(page, "Publicar").click();
  await trail(page).getByRole("link", { name: "Notas" }).click();
  await expect(page).toHaveURL("/posts");
  saves.answer();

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
  const { sent, answer } = await holdActions(page, `/posts/${id}/edit`);

  await button(page, "Publicar").click();
  await expect.poll(sent).toBe(1);
  await trail(page).getByRole("link", { name: "Notas" }).click();
  await expect(page).toHaveURL("/posts");
  answer();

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
    const saves = await holdSaves(page);
    const landed = page.waitForResponse("**/api/posts/*");

    await field(page, "Título").fill("Lo descartado");
    if (travels) await expect.poll(saves.sent).toBe(1);
    await button(page, "Descartar").click();
    saves.answer();

    await landed;
    await expect(page.getByText("Cambios descartados")).toBeVisible();
    expect(await readPost(id)).toMatchObject({
      title: "Original",
      hasChanges: false,
    });
    await expect(field(page, "Título")).toHaveValue("Original");
  });
}

// Clicks and types in the title and the text, as someone who doesn't wait would.
async function tryToWrite(page: Page) {
  for (const name of ["Título", "Texto"]) {
    const box = await page
      .getByRole("textbox", { name, exact: true, includeHidden: true })
      .boundingBox();
    await page.mouse.click(box!.x + 40, box!.y + 20);
    await page.keyboard.type("XX");
  }
}

test("nothing can be written while Descartar runs, and everything after it", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "descartar-lento", "admin");
  const { id } = await saveComplete(admin.id, {
    state: "changes",
    body: textBody("Texto nuevo"),
    published: { title: "Original", body: textBody("Texto publicado") },
  });
  await openPost(page, id);
  const { sent, answer } = await holdActions(page, `/posts/${id}/edit`);

  await button(page, "Descartar").click();
  await expect.poll(sent).toBe(1);
  await tryToWrite(page);
  answer();

  await expect(page.getByText("Cambios descartados")).toBeVisible();
  await expect(field(page, "Título")).toHaveValue("Original");
  await expect(field(page, "Texto")).toHaveText("Texto publicado");
  await field(page, "Título").fill("Otra vez");
  await expect.poll(async () => (await saved(id))?.title).toBe("Otra vez");
});

test("Deshacer after Descartar brings back what was written, which saves itself", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "deshacer-descartar", "admin");
  const { id } = await saveComplete(admin.id, {
    state: "changes",
    body: textBody("Texto nuevo"),
    published: { title: "Original", body: textBody("Texto publicado") },
  });
  await openPost(page, id);
  const notice = page.getByRole("dialog", { name: "Cambios descartados" });

  await button(page, "Descartar").click();
  await expect(field(page, "Título")).toHaveValue("Original");
  await expect(page.getByText("Publicada", { exact: true })).toBeVisible();
  await button(notice, "Deshacer").click();

  await expect(notice).toHaveCount(0);
  await expect(page.getByText("Cambios recuperados")).toBeVisible();
  await expect(field(page, "Título")).toHaveValue("Llueve en Loreto");
  await expect(field(page, "Texto")).toHaveText("Texto nuevo");
  await expect(page.getByText("Con cambios")).toBeVisible();
  expect(await readPost(id)).toMatchObject({
    title: "Llueve en Loreto",
    body: textBody("Texto nuevo"),
    hasChanges: true,
  });
});

test("Deshacer after Descartar goes at the first change, so it never erases what is written next", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "escribir-tras-descartar", "admin");
  const { id } = await saveComplete(admin.id, {
    state: "changes",
    body: textBody("Texto nuevo"),
    published: { title: "Original", body: textBody("Texto publicado") },
  });
  await openPost(page, id);
  const notice = page.getByRole("dialog", { name: "Cambios descartados" });

  await button(page, "Descartar").click();
  await expect(field(page, "Texto")).toHaveText("Texto publicado");
  await field(page, "Bajada").focus();
  await expect(button(notice, "Deshacer")).toBeVisible();
  await field(page, "Bajada").fill("Escrita después");

  // Sooner than it closes by itself.
  await expect(notice).toHaveCount(0, { timeout: 2000 });
  await expect
    .poll(() => saved(id))
    .toMatchObject({ title: "Original", summary: "Escrita después" });

  // The text counts as a change too, and a second notice goes the same way.
  await button(page, "Descartar").click();
  await expect(button(notice, "Deshacer")).toBeVisible();
  await field(page, "Texto").getByRole("paragraph").first().click();
  await expect(button(notice, "Deshacer")).toBeVisible();
  await page.keyboard.type("Y ");
  await expect(notice).toHaveCount(0, { timeout: 2000 });
});

test("Deshacer after Descartar is there only while its page is", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "descartar-y-salir", "admin");
  const { id } = await saveComplete(admin.id, {
    state: "changes",
    published: { title: "Original" },
  });
  await openPost(page, id);
  const notice = page.getByText("Cambios descartados");
  const leave = () => trail(page).getByRole("link", { name: "Notas" }).click();

  await button(page, "Descartar").click();
  await expect(notice).toBeVisible();
  await leave();
  await expect(page).toHaveURL("/posts");
  await expect(notice).toHaveCount(0);

  await page.goBack();
  await field(page, "Título").fill("Otra vez");
  await expect(page.getByText("Con cambios")).toBeVisible();
  const { sent, answer } = await holdActions(page, `/posts/${id}/edit`);
  await button(page, "Descartar").click();
  await expect.poll(sent).toBe(1);
  await leave();
  await expect(page).toHaveURL("/posts");
  answer();

  await expect(notice).toBeVisible();
  await expect(button(page, "Deshacer")).toHaveCount(0);
  await page.goBack();
  await expect(field(page, "Título")).toHaveValue("Original");
  expect((await readPost(id)).hasChanges).toBe(false);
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

test("a Descartar that answers after its limit still brings back what was published", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "descartar-tarde", "admin");
  const { id } = await saveComplete(admin.id, {
    state: "changes",
    published: { title: "Original" },
  });
  await page.clock.install();
  await openPost(page, id);
  const { sent, answer } = await holdActions(page, `/posts/${id}/edit`);

  await button(page, "Descartar").click();
  await expect.poll(sent).toBe(1);
  await page.clock.fastForward(30_000);
  await expect(
    page.getByText("No se pudo completar el pedido.").first(),
  ).toBeVisible();
  answer();

  await expect(page.getByText("Cambios descartados")).toBeVisible();
  await expect(field(page, "Título")).toHaveValue("Original");
  await expect(page.getByText("Publicada", { exact: true })).toBeVisible();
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
  const { answer } = await holdActions(page, `/posts/${id}/edit`);
  await page.keyboard.press("Enter");
  await expect(button(page, "Más acciones")).toBeDisabled();
  await expect(button(page, "Más acciones")).toBeFocused();
  answer();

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
  const { sent } = await holdActions(page, `/posts/${id}/edit`);

  await button(page, "Publicar").click();
  await expect.poll(sent).toBe(1);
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

  // The category picker too.
  await page.getByRole("combobox", { name: "Agregar categoría" }).click();
  const search = page.getByRole("combobox", { name: "Buscar una categoría" });
  await expect(search).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(`/posts/${id}`);
  await page.goForward();
  await expect(button(page, "Más acciones")).toBeVisible();
  await expect(search).toHaveCount(0);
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
  const { sent, answer } = await holdRequests(
    page,
    `**/posts/${id}/edit*`,
    "GET",
  );

  await field(page, "Título").fill("Corregida");
  await field(page, "Bajada").focus();
  await landed;
  await expect.poll(sent).toBe(1);

  await expect(button(page, "Publicar cambios")).toBeEnabled();
  await expect(button(page, "Descartar")).toBeEnabled();
  await expect(page.getByText("Publicada", { exact: true })).toBeVisible();
  answer();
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

test("staff add a cover with its caption, change it and remove it", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "portada", "guest");
  const { id } = await savePost({ authorId: guest.id, title: "Llueve" });
  await openPost(page, id);

  await button(page, "Agregar foto de portada").click();
  const dialog = photoWindow(page);
  await expect(dialog.getByText("JPG, PNG o WebP · hasta 15 MB")).toBeVisible();
  await expect(button(page, "Guardar")).toBeDisabled();
  await expect(button(page, "Elegir archivo")).toHaveAccessibleDescription(
    "JPG, PNG o WebP · hasta 15 MB",
  );
  await pickFile(
    page,
    "Elegir archivo",
    await jpeg("corte-agua.jpg", { width: 1500, height: 2000 }),
  );
  await expect(
    dialog.getByText("1.500 × 2.000", { exact: true }),
  ).toBeVisible();
  await expect(photoNotice(page)).toHaveText("corte-agua.jpg, 1.500 × 2.000.");
  await expect(field(page, "Descripción")).toBeFocused();
  await button(page, "Sin recortar").click();
  await expect(
    dialog.getByText("Se ve entera; el sitio llena el resto con gris."),
  ).toBeVisible();
  await button(page, "Guardar").click();
  await expect(
    dialog.getByText("Escriba la descripción de la foto."),
  ).toBeVisible();
  await field(page, "Descripción").fill("La zanja de la avenida");
  await button(page, "Guardar").click();

  await expect(dialog).toHaveCount(0);
  const cover = page.getByRole("img", { name: "La zanja de la avenida" });
  await expect(cover).toBeVisible();
  await expect
    .poll(() =>
      cover.evaluate((image) => (image as HTMLImageElement).naturalWidth),
    )
    .toBe(1200);
  await expect(button(page, "Cambiar")).toBeFocused();
  // Nothing takes room from the photo, or a 16:9 one would leave a strip at its sides.
  const box = (await cover.boundingBox())!;
  expect(box.width / box.height).toBeCloseTo(16 / 9, 3);
  await field(page, "Epígrafe").fill("Las cuadrillas trabajan.");
  await expect(page.getByText("24 / 300")).toBeVisible();
  await expect
    .poll(() => savedCover(id))
    .toEqual({
      caption: "Las cuadrillas trabajan.",
      cover: { alt: "La zanja de la avenida", width: 1200, height: 1600 },
    });

  await page.reload();
  await expect(cover).toBeVisible();
  await expect(field(page, "Epígrafe")).toHaveValue("Las cuadrillas trabajan.");

  await button(page, "Cambiar").click();
  await expect(button(page, "Elegir archivo")).toBeVisible();
  await pickFile(page, "Elegir archivo", await jpeg("otra.jpg"));
  await pickFile(
    page,
    "Cambiar archivo",
    await jpeg("la-buena.jpg", { width: 1000, height: 500 }),
  );
  await expect(photoNotice(page)).toHaveText("la-buena.jpg, 1.000 × 500.");
  await field(page, "Descripción").fill("Los camiones de agua");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("img", { name: "Los camiones de agua" }),
  ).toBeVisible();
  await expect(cover).toHaveCount(0);
  // Every file starts cropped to the shape of its space.
  await expect
    .poll(async () => (await savedCover(id)).cover)
    .toEqual({ alt: "Los camiones de agua", width: 888, height: 500 });

  await button(page, "Quitar").click();
  await expect(button(page, "Agregar foto de portada")).toBeFocused();
  await expect.poll(async () => (await savedCover(id)).cover).toBeNull();
  await expect(field(page, "Epígrafe")).toHaveValue("Las cuadrillas trabajan.");
});

// The picture inside the frame, without the shape written in its corner.
async function framePicture(page: Page) {
  const label = (await photoWindow(page)
    .getByText("16:9", { exact: true })
    .boundingBox())!;
  const x = label.x - 8;
  const y = label.y - 8;
  const width = 556;
  const height = 312;
  const picture = await page.screenshot({
    clip: {
      x: x + width / 2 - 5,
      y: y + height / 2 - 5,
      width: 10,
      height: 10,
    },
  });
  return {
    x: x + width / 2,
    y: y + height / 2,
    middle: await middleOf(picture),
  };
}

test("staff crop a cover: what is in the frame is what is saved", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "recortar", "guest");
  const { id } = await savePost({ authorId: guest.id });
  await openPost(page, id);
  await button(page, "Agregar foto de portada").click();
  await pickFile(page, "Elegir archivo", {
    name: "parada.jpg",
    mimeType: "image/jpeg",
    buffer: await sidewaysPhoto({ width: 1500, height: 3000 }),
  });
  await expect(photoNotice(page)).toHaveText("parada.jpg, 1.500 × 3.000.");
  await expect(button(page, "Recortar")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const across = page.getByRole("slider", { name: "Posición horizontal" });
  const down = page.getByRole("slider", { name: "Posición vertical" });
  const zoom = page.getByRole("slider", { name: "Zoom" });
  // The frame is as wide as the photo: it only moves up and down.
  await expect(across).toBeDisabled();
  await expect(down).toHaveValue("50");
  await expect(button(page, "Alejar")).toBeDisabled();
  await expect(async () => {
    const { middle } = await framePicture(page);
    expect(middle.x).toBeCloseTo(0.5, 1);
    expect(middle.y).toBeCloseTo(0.5, 1);
  }).toPass();

  // Far past its edge, and back a little: the photo follows the pointer again only once it is under it.
  const { x, y } = await framePicture(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 900, { steps: 5 });
  await expect(down).toHaveValue("0");
  await page.mouse.move(x, y - 100, { steps: 5 });
  await page.mouse.up();
  // 100 of the frame's 556 pixels are 270 of the photo's 1500, and 270 of its 3000 are 0.09.
  expect((await framePicture(page)).middle.y).toBeCloseTo(0.59, 1);
  await page.mouse.move(x, y);
  await expect(down).toHaveValue("63");
  await expect(down).toHaveAttribute("aria-valuetext", "63 % hacia arriba");
  // The arrows go on from where the pointer left it.
  await page.keyboard.press("ArrowUp");
  await expect(down).toHaveValue("64");

  await button(page, "Acercar").click();
  await expect(zoom).toHaveAttribute("aria-valuetext", "125%");
  await zoom.focus();
  await page.keyboard.press("PageUp");
  await expect(zoom).toHaveAttribute("aria-valuetext", "150%");
  // Each arrow takes the photo to its own side, so more of the other one shows.
  await across.focus();
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowLeft");
  await expect(across).toHaveValue("99");
  await down.focus();
  await page.keyboard.press("End");
  const { middle: shown } = await framePicture(page);
  // Zoomed 1.5 times the box is 1000 × 562 pixels, at the photo's bottom left.
  expect(shown.x).toBeCloseTo(505 / 1500, 1);
  expect(shown.y).toBeCloseTo((3000 - 281) / 3000, 1);

  await field(page, "Descripción").fill("La cuadrilla");
  await button(page, "Guardar").click();
  const cover = page.getByRole("img", { name: "La cuadrilla" });
  await expect(cover).toBeVisible({ timeout: 15_000 });
  await expect
    .poll(async () => (await savedCover(id)).cover)
    .toEqual({ alt: "La cuadrilla", width: 1000, height: 563 });
  const [file] = await db.query.images.findMany({
    where: { alt: "La cuadrilla" },
  });
  const kept = await middleOf(
    await readFile(path.join(mediaDir, file!.filename)),
  );
  expect(Math.abs(kept.x - shown.x)).toBeLessThan(0.02);
  expect(Math.abs(kept.y - shown.y)).toBeLessThan(0.02);
});

test("the small photo warning judges what the crop leaves, and the photo can still be saved", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "recorte-chico", "guest");
  const { id } = await savePost({ authorId: guest.id });
  await openPost(page, id);
  await button(page, "Agregar foto de portada").click();
  await pickFile(page, "Elegir archivo", await jpeg("plaza.jpg"));
  const words = "Esta imagen es chica para este espacio y puede verse borrosa.";
  const warning = page.getByText(words, { exact: true });

  // 1200 pixels, 1.5 times closer, are 800: just enough.
  await button(page, "Acercar").click({ clickCount: 2 });
  await expect(page.getByRole("slider", { name: "Zoom" })).toHaveAttribute(
    "aria-valuetext",
    "150%",
  );
  await expect(warning).toHaveCount(0);
  await button(page, "Acercar").click();
  await expect(warning).toBeVisible();
  await expect(photoNotice(page)).toHaveText(
    `plaza.jpg, 1.200 × 675. ${words}`,
  );
  await button(page, "Sin recortar").click();
  await expect(warning).toHaveCount(0);

  // Another file starts over.
  await pickFile(page, "Cambiar archivo", await jpeg("otra.jpg"));
  await expect(photoNotice(page)).toHaveText("otra.jpg, 1.200 × 675.");
  await expect(button(page, "Recortar")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(button(page, "Alejar")).toBeDisabled();

  await pickFile(
    page,
    "Cambiar archivo",
    await jpeg("alcanza.jpg", { width: 800, height: 450 }),
  );
  await expect(photoNotice(page)).toHaveText("alcanza.jpg, 800 × 450.");
  await expect(warning).toHaveCount(0);
  await pickFile(
    page,
    "Cambiar archivo",
    await jpeg("chica.jpg", { width: 640, height: 360 }),
  );
  await expect(warning).toBeVisible();
  await field(page, "Descripción").fill("Una foto chica");
  await button(page, "Guardar").click();

  await expect(page.getByRole("img", { name: "Una foto chica" })).toBeVisible();
});

test("the zoom's + stays under the pointer when the small photo warning comes", async ({
  context,
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const guest = await logInBrowser(context, "zoom-quieto", "guest");
  const { id } = await savePost({ authorId: guest.id });
  await openPost(page, id);
  await button(page, "Agregar foto de portada").click();
  await pickFile(page, "Elegir archivo", await jpeg("plaza.jpg"));
  await expect(button(page, "Acercar")).toBeEnabled();
  await page.waitForFunction(() =>
    document.getAnimations().every((one) => one.playState !== "running"),
  );
  const plus = (await button(page, "Acercar").boundingBox())!;
  await page.mouse.move(plus.x + plus.width / 2, plus.y + plus.height / 2);

  for (const zoom of [125, 150, 175, 200, 225, 250, 275, 300]) {
    await page.mouse.down();
    await page.mouse.up();
    await expect(page.getByRole("slider", { name: "Zoom" })).toHaveAttribute(
      "aria-valuetext",
      `${zoom}%`,
    );
  }

  await expect(
    page.getByText(
      "Esta imagen es chica para este espacio y puede verse borrosa.",
      { exact: true },
    ),
  ).toBeVisible();
  const { y } = (await button(page, "Sin recortar").boundingBox())!;
  await button(page, "Sin recortar").click();
  expect((await button(page, "Sin recortar").boundingBox())!.y).toBe(y);
});

test("on a small phone the photo window fits, also held sideways", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "ventana-chica", "guest");
  const { id } = await savePost({ authorId: guest.id });
  await openPost(page, id);
  await page.setViewportSize({ width: 360, height: 740 });
  await button(page, "Agregar foto de portada").click();
  await pickFile(page, "Elegir archivo", await jpeg("plaza.jpg"));
  await expect(button(page, "Cambiar archivo")).toBeVisible();

  for (const width of [390, 360, 320]) {
    await page.setViewportSize({ width, height: 740 });
    expect(
      await photoWindow(page).evaluate(
        (dialog) => dialog.scrollWidth - dialog.clientWidth,
      ),
    ).toBe(0);
  }

  // Room is left around the picture, or a finger could not scroll the window past it.
  await page.setViewportSize({ width: 667, height: 375 });
  const dialog = (await photoWindow(page).boundingBox())!;
  const shape = (await photoWindow(page)
    .getByText("16:9", { exact: true })
    .boundingBox())!;
  expect(shape.x - dialog.x).toBeGreaterThan(120);
});

test("the crop holds still while the photo is sent, and the focus stays where it was", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "recorte-enviado", "guest");
  const { id } = await savePost({ authorId: guest.id });
  await openPost(page, id);
  let refuse = () => {};
  const refused = new Promise<void>((done) => (refuse = done));
  await page.route("**/api/images?*", async (route) => {
    await refused;
    await route.abort();
  });
  await button(page, "Agregar foto de portada").click();
  await pickFile(
    page,
    "Elegir archivo",
    await jpeg("alta.jpg", { width: 900, height: 1200 }),
  );
  await field(page, "Descripción").fill("La plaza");
  const down = page.getByRole("slider", { name: "Posición vertical" });
  await down.focus();
  await page.keyboard.press("Home");

  await page.keyboard.press("Enter");
  await expect(button(page, "Espere Guardar")).toBeDisabled();
  await expect(down).toHaveAttribute("aria-disabled", "true");
  await expect(
    photoWindow(page).getByRole("group", { name: "Zoom" }),
  ).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("End");
  await expect(down).toHaveValue("0");
  refuse();

  await expect(
    page.getByText("No se pudo completar el pedido. Inténtelo de nuevo."),
  ).toBeVisible();
  await expect(down).toBeFocused();
  await page.keyboard.press("End");
  await expect(down).toHaveValue("100");
});

test("a photo between 10 and 15 MB arrives whole, and a bigger one is refused before it is sent", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "foto-grande", "guest");
  const { id } = await savePost({ authorId: guest.id });
  await openPost(page, id);
  await button(page, "Agregar foto de portada").click();
  const small = await jpeg("enorme.jpg");
  await pickFile(page, "Elegir archivo", {
    ...small,
    buffer: Buffer.concat([small.buffer, Buffer.alloc(15 * 1024 * 1024)]),
  });
  await expect(
    page.getByText("La foto pesa más de 15 MB. Elija una más liviana."),
  ).toBeVisible();
  await expect(button(page, "Guardar")).toBeDisabled();

  const noise = await sharp({
    create: {
      width: 2200,
      height: 2000,
      channels: 3,
      background: "black",
      noise: { type: "gaussian", mean: 128, sigma: 60 },
    },
  })
    .png()
    .toBuffer();
  expect(noise.length).toBeGreaterThan(10 * 1024 * 1024);
  expect(noise.length).toBeLessThan(15 * 1024 * 1024);
  await pickFile(page, "Elegir archivo", {
    name: "pesada.png",
    mimeType: "image/png",
    buffer: noise,
  });
  await expect(page.getByText(/La foto pesa/)).toHaveCount(0);
  // Whole, so a file cut on its way would not have this height.
  await button(page, "Sin recortar").click();
  await field(page, "Descripción").fill("Una foto pesada");
  await button(page, "Guardar").click();

  await expect(page.getByRole("img", { name: "Una foto pesada" })).toBeVisible({
    timeout: 15_000,
  });
  await expect
    .poll(async () => (await savedCover(id)).cover)
    .toEqual({ alt: "Una foto pesada", width: 1200, height: 1091 });
});

test("a photo of over 70 megapixels is refused before it is sent", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "muchos-pixeles", "guest");
  const { id } = await savePost({ authorId: guest.id });
  await openPost(page, id);
  await button(page, "Agregar foto de portada").click();

  await pickFile(page, "Elegir archivo", {
    name: "gigante.png",
    mimeType: "image/png",
    buffer: await photo({ width: 8367, height: 8367 }).png().toBuffer(),
  });

  await expect(
    page.getByText(
      "La foto tiene demasiados píxeles: se admiten hasta 70 megapíxeles. Elija una más chica.",
    ),
  ).toBeVisible();
  await expect(button(page, "Guardar")).toBeDisabled();
});

test("a file that is not a photo is refused, and keeps the one already picked", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "no-es-foto", "guest");
  const { id } = await savePost({ authorId: guest.id });
  await openPost(page, id);
  await button(page, "Agregar foto de portada").click();
  const refusal = page.getByText(
    "El archivo no es una foto JPG, PNG o WebP, o está dañado. Elija otro.",
  );

  await pickFile(page, "Elegir archivo", {
    name: "informe.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF"),
  });
  await expect(refusal).toBeVisible();
  await pickFile(page, "Elegir archivo", await jpeg("plaza.jpg"));
  await expect(refusal).toHaveCount(0);
  await expect(photoNotice(page)).toHaveText("plaza.jpg, 1.200 × 675.");
  await pickFile(page, "Cambiar archivo", {
    name: "rota.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from("no es una foto"),
  });

  await expect(refusal).toBeVisible();
  await expect(photoNotice(page)).toHaveText("plaza.jpg, 1.200 × 675.");
});

test("a photo dropped in the window is picked, and one dropped beside it is not opened", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "arrastrar", "guest");
  const { id } = await savePost({ authorId: guest.id });
  await openPost(page, id);
  await button(page, "Agregar foto de portada").click();
  const { buffer } = await jpeg("arrastrada.jpg");
  const dataTransfer = await page.evaluateHandle((base64) => {
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const transfer = new DataTransfer();
    transfer.items.add(
      new File([bytes], "arrastrada.jpg", { type: "image/jpeg" }),
    );
    return transfer;
  }, buffer.toString("base64"));

  const isCancelled = await photoWindow(page)
    .getByRole("heading", { name: "Foto de portada" })
    .evaluate(
      (heading, transfer) =>
        ["dragover", "drop"].map(
          (type) =>
            !heading.dispatchEvent(
              new DragEvent(type, {
                dataTransfer: transfer,
                bubbles: true,
                cancelable: true,
              }),
            ),
        ),
      dataTransfer,
    );
  expect(isCancelled).toEqual([true, true]);
  await expect(photoNotice(page)).toHaveText("");

  await page
    .getByText("Arrastre una foto aquí")
    .dispatchEvent("drop", { dataTransfer });
  await expect(photoNotice(page)).toHaveText("arrastrada.jpg, 1.200 × 675.");
});

// Holds each upload until the test lets it go.
async function heldUploads(page: Page) {
  let release = () => {};
  const released = new Promise<void>((done) => (release = done));
  let count = 0;
  await page.route("**/api/images?*", async (route) => {
    count++;
    await released;
    // The page may have given up on it.
    await route.continue().catch(() => {});
  });
  return { release, count: () => count };
}

test("a double click on Guardar uploads the photo once", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "doble-foto", "guest");
  const { id } = await savePost({ authorId: guest.id });
  await openPost(page, id);
  const uploads = await heldUploads(page);
  await button(page, "Agregar foto de portada").click();
  await pickFile(page, "Elegir archivo", await jpeg("plaza.jpg"));
  await field(page, "Descripción").fill("La plaza");

  await button(page, "Guardar").dblclick();
  await expect(button(page, "Espere Guardar")).toBeDisabled();
  // It was sent already, so a correction made now would be lost.
  await expect(field(page, "Descripción")).not.toBeEditable();
  await expect(button(page, "Sin recortar")).toBeDisabled();
  await expect(button(page, "Acercar")).toBeDisabled();
  await field(page, "Descripción").press("Enter");
  uploads.release();

  await expect(page.getByRole("img", { name: "La plaza" })).toBeVisible();
  expect(uploads.count()).toBe(1);
});

test("cancelling while a photo is on its way leaves the post without it", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "cancelar-foto", "guest");
  const { id } = await savePost({ authorId: guest.id });
  await openPost(page, id);
  const uploads = await heldUploads(page);
  await button(page, "Agregar foto de portada").click();
  await pickFile(page, "Elegir archivo", await jpeg("plaza.jpg"));
  await field(page, "Descripción").fill("La plaza");
  const cancelled = page.waitForEvent("requestfailed");
  await button(page, "Guardar").click();
  await expect.poll(uploads.count).toBe(1);

  await button(page, "Cancelar").click();

  await cancelled;
  uploads.release();
  await expect(photoWindow(page)).toHaveCount(0);
  await expect(button(page, "Agregar foto de portada")).toBeFocused();
  await button(page, "Agregar foto de portada").click();
  await expect(button(page, "Elegir archivo")).toBeVisible();
  expect((await savedCover(id)).cover).toBeNull();
});

test("leaving the page while a photo is on its way gives up on it, and coming back shows no window", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "irse-con-foto", "guest");
  const { id } = await savePost({ authorId: guest.id, title: "Antes" });
  await page.goto("/posts");
  await page.getByRole("link", { name: "Antes" }).click();
  await expect(page).toHaveURL(`/posts/${id}/edit`);
  const uploads = await heldUploads(page);
  await button(page, "Agregar foto de portada").click();
  await pickFile(page, "Elegir archivo", await jpeg("plaza.jpg"));
  await field(page, "Descripción").fill("La plaza");
  const cancelled = page.waitForEvent("requestfailed");
  await button(page, "Guardar").click();
  await expect.poll(uploads.count).toBe(1);

  await page.goBack();
  await expect(page).toHaveURL("/posts");
  await expect(photoWindow(page)).toHaveCount(0);
  await cancelled;
  uploads.release();

  await page.goForward();
  await expect(page).toHaveURL(`/posts/${id}/edit`);
  await expect(button(page, "Agregar foto de portada")).toBeVisible();
  await expect(photoWindow(page)).toHaveCount(0);
  await button(page, "Agregar foto de portada").click();
  await expect(button(page, "Elegir archivo")).toBeVisible();
  await expect(page.getByText("plaza.jpg")).toHaveCount(0);
  expect((await savedCover(id)).cover).toBeNull();
});

test("an upload that fails says so, keeps the photo and its description, and works again", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "foto-falla", "guest");
  const { id } = await savePost({ authorId: guest.id });
  await openPost(page, id);
  await button(page, "Agregar foto de portada").click();
  await pickFile(page, "Elegir archivo", await jpeg("plaza.jpg"));
  await field(page, "Descripción").fill("La plaza");
  const cookies = await context.cookies();

  await page.route("**/api/images?*", (route) => route.abort(), { times: 1 });
  await button(page, "Guardar").click();
  await expect(
    page.getByText("No se pudo completar el pedido. Inténtelo de nuevo."),
  ).toBeVisible();
  await context.clearCookies();
  await button(page, "Guardar").click();
  await expect(
    page.getByText(
      "Su sesión terminó. Entre de nuevo en otra pestaña y vuelva a guardar la foto.",
    ),
  ).toBeVisible();
  await context.addCookies(cookies);
  await button(page, "Guardar").click();

  await expect(page.getByRole("img", { name: "La plaza" })).toBeVisible();
});

test("Descartar brings back the published cover and caption", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "descartar-foto", "admin");
  const cover = await saveImage({ alt: "La publicada" });
  const { id } = await saveComplete(admin.id, {
    state: "changes",
    published: { coverImageId: cover.id, caption: "El publicado" },
  });
  await openPost(page, id);
  await expect(page.getByRole("img", { name: "Una foto" })).toBeVisible();

  await button(page, "Descartar").click();

  await expect(page.getByRole("img", { name: "La publicada" })).toBeVisible();
  await expect(field(page, "Epígrafe")).toHaveValue("El publicado");
  await page.reload();
  await expect(page.getByRole("img", { name: "La publicada" })).toBeVisible();
});

// Keeps the browser reading every photo until the test lets it go.
async function heldReads(page: Page) {
  await page.evaluate(() => {
    let release = () => {};
    const released = new Promise<void>((done) => (release = done));
    const { decode } = HTMLImageElement.prototype;
    HTMLImageElement.prototype.decode = async function () {
      await released;
      return decode.call(this);
    };
    Object.assign(window, { releasePhotoReads: release });
  });
  return () =>
    page.evaluate(() =>
      (
        window as unknown as { releasePhotoReads: () => void }
      ).releasePhotoReads(),
    );
}

test("nothing is saved while the photo that replaces another is being read", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "leyendo", "guest");
  const { id } = await savePost({ authorId: guest.id });
  await openPost(page, id);
  await button(page, "Agregar foto de portada").click();
  await pickFile(page, "Elegir archivo", await jpeg("vieja.jpg"));
  await field(page, "Descripción").fill("La nueva");
  const release = await heldReads(page);

  await pickFile(
    page,
    "Cambiar archivo",
    await jpeg("nueva.jpg", { width: 1000, height: 500 }),
  );
  await expect(button(page, "Guardar")).toBeDisabled();
  await expect(button(page, "Cambiar archivo")).toBeDisabled();
  await field(page, "Descripción").press("Enter");
  await release();

  await expect(photoNotice(page)).toHaveText("nueva.jpg, 1.000 × 500.");
  await button(page, "Guardar").click();
  await expect(page.getByRole("img", { name: "La nueva" })).toBeVisible();
  await expect
    .poll(async () => (await savedCover(id)).cover)
    .toEqual({ alt: "La nueva", width: 888, height: 500 });
});

test("the window takes no clicks while it closes", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "cerrandose", "guest");
  const { id } = await savePost({ authorId: guest.id });
  await openPost(page, id);
  const uploads = await heldUploads(page);
  await button(page, "Agregar foto de portada").click();
  await pickFile(page, "Elegir archivo", await jpeg("plaza.jpg"));
  await field(page, "Descripción").fill("La plaza");
  const save = (await button(page, "Guardar").boundingBox())!;
  // Long enough to click in the middle of it.
  await page.addStyleTag({
    content: "[role=dialog] { animation-duration: 2s !important; }",
  });

  await button(page, "Cancelar").click();
  await expect(photoWindow(page)).toHaveAttribute("data-closed");
  await page.mouse.click(save.x + save.width / 2, save.y + save.height / 2);

  await expect(photoWindow(page)).toHaveCount(0);
  expect(uploads.count()).toBe(0);
  uploads.release();
});

test("closing or reloading warns while a photo is on its way", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "aviso-foto", "guest");
  const { id } = await savePost({ authorId: guest.id });
  await openPost(page, id);
  const uploads = await heldUploads(page);
  const warnings: string[] = [];
  page.on("dialog", async (dialog) => {
    warnings.push(dialog.type());
    await dialog.accept();
  });
  await button(page, "Agregar foto de portada").click();
  await pickFile(page, "Elegir archivo", await jpeg("plaza.jpg"));
  await field(page, "Descripción").fill("La plaza");
  await button(page, "Guardar").click();
  await expect.poll(uploads.count).toBe(1);

  await page.reload();

  expect(warnings).toEqual(["beforeunload"]);
  uploads.release();
});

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
  const saves = await holdSaves(page);

  await field(page, "Título").fill("Primero");
  await expect.poll(saves.sent).toBe(1);
  await field(page, "Título").fill("Lo último");
  await sendToTrash(page);
  saves.answer();

  await expect(page).toHaveURL("/posts");
  await expect(page.getByText("Nota enviada a la Papelera")).toBeVisible();
  await expect(page.getByText(/no existe|No se pudo/)).toHaveCount(0);
  expect((await saved(id))?.title).toBe("Lo último");
  await button(page, "Deshacer").click();
  await page.getByRole("link", { name: "Lo último" }).click();
  await expect(field(page, "Título")).toHaveValue("Lo último");
});

test("nothing can be written while Eliminar runs, until the list shows, and Deshacer gives the fields back", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "eliminar-tarde", "admin");
  const { id } = await saveComplete(admin.id);
  await openPost(page, id);
  const action = await holdActions(page, `/posts/${id}/edit`);
  const list = await holdRequests(page, "**/posts?_rsc=*", "GET");

  await sendToTrash(page);
  await expect.poll(action.sent).toBe(1);
  await tryToWrite(page);
  action.answer();
  await expect(page.getByText("Nota enviada a la Papelera")).toBeVisible();
  await expect(page).toHaveURL(`/posts/${id}/edit`);
  await tryToWrite(page);
  list.answer();

  await expect(page).toHaveURL("/posts");
  await expect(page.getByText(/no existe|No se pudo/)).toHaveCount(0);
  await button(page, "Deshacer").click();
  await expect(page.getByText("Nota recuperada")).toBeVisible();
  await page.goBack();
  await expect(field(page, "Título")).toHaveValue("Llueve en Loreto");
  await field(page, "Título").fill("De vuelta");
  await expect.poll(async () => (await saved(id))?.title).toBe("De vuelta");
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
  await expect(page.getByText(/No se (pudo guardar|guardó)/)).toHaveCount(0);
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
  const { sent, answer } = await holdActions(page, `/posts/${id}/edit`);

  await sendToTrash(page);
  await expect.poll(sent).toBe(1);
  await page
    .getByRole("navigation", { name: "Menú" })
    .getByRole("link", { name: "Categorías" })
    .click();
  await expect(page).toHaveURL("/categories");
  answer();

  await expect(page.getByText("Nota enviada a la Papelera")).toBeVisible();
  await expect(page).toHaveURL("/categories");
  await button(page, "Deshacer").click();
  await expect(page.getByText("Nota recuperada")).toBeVisible();
  expect((await readPost(id)).trashedAt).toBeNull();
});

test("Eliminar on a post that is gone says so each time, and once it is back saves the last words first", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "eliminar-recuperada", "admin");
  const { id } = await saveComplete(admin.id);
  await openPost(page, id);
  await db.update(posts).set({ trashedAt: new Date() });
  const gone = page.getByText("La nota ya no existe.");
  await field(page, "Título").fill("Lo nuevo");
  await field(page, "Bajada").focus();
  await expect(gone.first()).toBeVisible();
  await page.getByLabel("Cerrar aviso").click();
  await expect(gone).toHaveCount(0);

  await sendToTrash(page);
  await expect(gone.first()).toBeVisible();
  await expect(page).toHaveURL(`/posts/${id}/edit`);

  await db.update(posts).set({ trashedAt: null });
  await sendToTrash(page);
  await expect(page).toHaveURL("/posts");
  await expect(page.getByText("Nota enviada a la Papelera")).toBeVisible();
  expect((await saved(id))?.title).toBe("Lo nuevo");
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
  const { sent, answer } = await holdActions(page, `/posts/${id}/edit`);

  await sendToTrash(page);
  await expect.poll(sent).toBe(1);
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

test.describe("the text", () => {
  const text = (page: Page) => field(page, "Texto");
  const linkWindow = (page: Page) =>
    page.getByRole("dialog", { name: "Enlace" });

  async function savedBlocks(id: number) {
    return (await saved(id))!.body.root.children;
  }

  // As another page or program leaves it in the clipboard.
  function paste(page: Page, html: string) {
    return text(page).evaluate((element, content) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text/html", content);
      element.dispatchEvent(
        new ClipboardEvent("paste", {
          clipboardData,
          bubbles: true,
          cancelable: true,
        }),
      );
    }, html);
  }

  // By a click in the first line, before its first letter or after its last one.
  function cursorAt(page: Page, edge: "start" | "end") {
    const line = text(page).getByRole("paragraph").first();
    return line.click(
      edge === "start" ? { position: { x: 0, y: 12 } } : undefined,
    );
  }

  test("the toolbar formats what is written, and a reload keeps it", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "formato", "guest");
    const { id } = await savePost({ authorId: guest.id });
    await openPost(page, id);

    // Nobody has clicked in the text yet.
    await button(page, "Negrita").click();
    await expect(text(page)).toBeFocused();
    await expect(button(page, "Negrita")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.keyboard.type("Fuerte");
    await button(page, "Negrita").click();
    await button(page, "Cursiva").click();
    await page.keyboard.type(" suave");
    await button(page, "Cursiva").click();
    await page.keyboard.press("Enter");
    await button(page, "Párrafo").click();
    await page.getByRole("menuitem", { name: "Subtítulo" }).click();
    await expect(button(page, "Subtítulo")).toBeVisible();
    await expect(text(page)).toBeFocused();
    await page.keyboard.type("Los barrios");
    await page.keyboard.press("Enter");
    await button(page, "Lista").click();
    await page.keyboard.type("Juramento");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await button(page, "Lista numerada").click();
    await page.keyboard.type("Primero");

    const written = [
      {
        type: "paragraph",
        children: [
          { type: "text", text: "Fuerte", format: 1 },
          { type: "text", text: " suave", format: 2 },
        ],
      },
      {
        type: "heading",
        tag: "h2",
        children: [{ type: "text", text: "Los barrios", format: 0 }],
      },
      {
        type: "list",
        listType: "bullet",
        start: 1,
        children: [
          {
            type: "listitem",
            value: 1,
            children: [{ type: "text", text: "Juramento", format: 0 }],
          },
        ],
      },
      {
        type: "list",
        listType: "number",
        start: 1,
        children: [
          {
            type: "listitem",
            value: 1,
            children: [{ type: "text", text: "Primero", format: 0 }],
          },
        ],
      },
    ];
    await expect.poll(() => savedBlocks(id)).toEqual(written);

    await page.reload();
    await expect(
      text(page).getByRole("heading", { name: "Los barrios", level: 2 }),
    ).toBeVisible();
    await expect(text(page).getByRole("listitem")).toHaveText([
      "Juramento",
      "Primero",
    ]);
    await expect(text(page).getByText("Fuerte")).toHaveCSS(
      "font-weight",
      "700",
    );
    // Pressed again, the list goes away.
    await text(page).getByText("Primero").click();
    await expect(button(page, "Lista numerada")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await button(page, "Lista numerada").click();
    await expect(text(page).getByRole("listitem")).toHaveText(["Juramento"]);
  });

  test("the shortcuts write a subtitle, lists, bold and italic, and nothing else", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "atajos", "guest");
    const { id } = await savePost({ authorId: guest.id });
    await openPost(page, id);
    await text(page).click();

    for (const line of [
      "## Subtítulo",
      "**fuerte** y *suave*",
      "# numeral",
      "> cita",
      "~~tachado~~",
      "2026. Un año",
      "* asterisco",
    ]) {
      await page.keyboard.type(line);
      await page.keyboard.press("Enter");
    }
    await page.keyboard.type("- uno");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await page.keyboard.type("1. primero");
    await page.keyboard.press("ControlOrMeta+u");
    await page.keyboard.type(" sin subrayar");

    const plain = (words: string) => ({
      type: "paragraph",
      children: [{ type: "text", text: words, format: 0 }],
    });
    const list = (listType: string, words: string) => ({
      type: "list",
      listType,
      start: 1,
      children: [
        {
          type: "listitem",
          value: 1,
          children: [{ type: "text", text: words, format: 0 }],
        },
      ],
    });
    await expect
      .poll(() => savedBlocks(id))
      .toEqual([
        {
          type: "heading",
          tag: "h2",
          children: [{ type: "text", text: "Subtítulo", format: 0 }],
        },
        {
          type: "paragraph",
          children: [
            { type: "text", text: "fuerte", format: 1 },
            { type: "text", text: " y ", format: 0 },
            { type: "text", text: "suave", format: 2 },
          ],
        },
        plain("# numeral"),
        plain("> cita"),
        plain("~~tachado~~"),
        plain("2026. Un año"),
        plain("* asterisco"),
        list("bullet", "uno"),
        list("number", "primero sin subrayar"),
      ]);
  });

  test("a link is added, changed and removed in its window", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "enlace", "guest");
    const words = (value: string, format = 0) => ({
      type: "text" as const,
      text: value,
      format,
    });
    const paragraph = (...children: object[]) => [
      { type: "paragraph", children },
    ];
    const { id } = await savePost({
      authorId: guest.id,
      body: {
        root: {
          type: "root",
          children: [
            {
              type: "paragraph",
              children: [words("Saldrá a "), words("licitación", 1)],
            },
          ],
        },
      },
    });
    await openPost(page, id);
    await text(page).getByText("licitación").dblclick();

    await button(page, "Enlace (Ctrl+K)").click();
    const address = linkWindow(page).getByLabel("Dirección web");
    await expect(address).toBeFocused();
    await expect(linkWindow(page).getByLabel("Texto")).toHaveValue(
      "licitación",
    );
    await expect(
      linkWindow(page).getByRole("button", { name: "Quitar enlace" }),
    ).toHaveCount(0);
    for (const wrong of [
      "",
      "aguas.test",
      "mailto:a@aguas.test",
      "https://a b.test",
      "https://clarin.com@evil.com",
    ]) {
      await address.fill(wrong);
      await address.press("Enter");
      await expect(
        linkWindow(page).getByText(
          "Escriba una dirección que empiece con http:// o https://.",
        ),
      ).toBeVisible();
    }
    await address.fill("https://aguas.test/licitaciones");
    await linkWindow(page).getByRole("button", { name: "Guardar" }).click();

    await expect(linkWindow(page)).toHaveCount(0);
    await expect(text(page)).toBeFocused();
    await expect
      .poll(() => savedBlocks(id))
      .toEqual(
        paragraph(words("Saldrá a "), {
          type: "link",
          url: "https://aguas.test/licitaciones",
          children: [words("licitación", 1)],
        }),
      );

    await text(page).getByRole("link", { name: "licitación" }).click();
    await expect(address).toHaveValue("https://aguas.test/licitaciones");
    await linkWindow(page).getByLabel("Texto").fill("concurso");
    await address.fill("http://aguas.test");
    await linkWindow(page).getByRole("button", { name: "Guardar" }).click();
    await expect(
      text(page).getByRole("link", { name: "concurso" }),
    ).toHaveAttribute("href", "http://aguas.test/");

    await page.keyboard.press("ControlOrMeta+k");
    await expect(address).toHaveValue("http://aguas.test/");
    await linkWindow(page).getByRole("button", { name: "Cancelar" }).click();
    await expect(linkWindow(page)).toHaveCount(0);

    await page.keyboard.press("ControlOrMeta+k");
    await linkWindow(page)
      .getByRole("button", { name: "Quitar enlace" })
      .click();
    await expect(text(page).getByRole("link")).toHaveCount(0);
    await expect
      .poll(() => savedBlocks(id))
      .toEqual(paragraph(words("Saldrá a "), words("concurso", 1)));
  });

  test("a link with no text selected is written whole in its window", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "enlace-nuevo", "guest");
    const { id } = await savePost({ authorId: guest.id });
    await openPost(page, id);

    await button(page, "Enlace (Ctrl+K)").click();
    await expect(linkWindow(page).getByLabel("Texto")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(
      linkWindow(page).getByText("Escriba el texto del enlace."),
    ).toBeVisible();
    await page.keyboard.insertText("a".repeat(100_001));
    await page.keyboard.press("Enter");
    await expect(
      linkWindow(page).getByText(
        "El texto puede tener hasta 100.000 caracteres.",
      ),
    ).toBeVisible();
    await linkWindow(page).getByLabel("Texto").fill("el pliego");
    await linkWindow(page)
      .getByLabel("Dirección web")
      .fill("https://aguas.test");
    await page.keyboard.press("Enter");
    await expect(linkWindow(page)).toHaveCount(0);
    await page.keyboard.type(" completo");

    await expect(
      text(page).getByRole("link", { name: "el pliego", exact: true }),
    ).toHaveAttribute("href", "https://aguas.test/");
    await expect(text(page)).toHaveText("el pliego completo");
  });

  test("letters typed right after a refused link stay in its text", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "enlace-corregido", "guest");
    const { id } = await savePost({ authorId: guest.id });
    await page.clock.install();
    await openPost(page, id);
    await button(page, "Enlace (Ctrl+K)").click();
    await expect(linkWindow(page).getByLabel("Texto")).toBeFocused();

    // Holds the page's timers, as a busy computer does.
    await page.clock.pauseAt(Date.now() + 1000);
    await page.keyboard.press("Enter");
    await expect(
      linkWindow(page).getByText("Escriba el texto del enlace."),
    ).toBeVisible();
    await page.keyboard.type("el ");
    await page.clock.runFor(1000);
    await page.keyboard.type("pliego");

    await expect(linkWindow(page).getByLabel("Texto")).toHaveValue("el pliego");
    await expect(linkWindow(page).getByLabel("Dirección web")).toHaveValue("");
  });

  const alfaAndBeta = {
    root: {
      type: "root" as const,
      children: [
        {
          type: "paragraph" as const,
          children: [
            { type: "text" as const, text: "Ver ", format: 0 },
            {
              type: "link" as const,
              url: "https://alfa.test/",
              children: [
                { type: "text" as const, text: "la primera nota", format: 0 },
              ],
            },
            { type: "text" as const, text: " o ", format: 0 },
            {
              type: "link" as const,
              url: "https://beta.test/",
              children: [{ type: "text" as const, text: "otra", format: 0 }],
            },
          ],
        },
      ],
    },
  };

  test("the link window opens on the link that is clicked, and its button closes it", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "clic-en-enlace", "guest");
    const { id } = await savePost({ authorId: guest.id, body: alfaAndBeta });
    await openPost(page, id);
    const address = linkWindow(page).getByLabel("Dirección web");
    const alfa = text(page).getByRole("link", { name: "la primera nota" });

    await alfa.click();
    await expect(address).toHaveValue("https://alfa.test/");
    await text(page).getByRole("link", { name: "otra" }).click();
    await expect(address).toHaveValue("https://beta.test/");

    // Outside, the focus stays where the click put it.
    await field(page, "Título").click();
    await expect(linkWindow(page)).toHaveCount(0);
    await expect(field(page, "Título")).toBeFocused();

    await alfa.click();
    await expect(address).toBeFocused();
    await button(page, "Enlace (Ctrl+K)").click();
    await expect(linkWindow(page)).toHaveCount(0);
    await expect(text(page)).toBeFocused();
  });

  test("selecting part of a link with the mouse leaves the window closed", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "elegir-en-enlace", "guest");
    const { id } = await savePost({ authorId: guest.id, body: alfaAndBeta });
    await openPost(page, id);
    const link = text(page).getByRole("link", { name: "la primera nota" });
    // Away from the window's edge, where dragging scrolls the page.
    await text(page).evaluate((element) => element.scrollIntoView());
    const box = (await link.boundingBox())!;

    await page.mouse.move(box.x + 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + 60, box.y + box.height / 2, { steps: 5 });
    await page.mouse.up();

    await button(page, "Negrita").click();
    // The bold part and the rest of the link.
    await expect
      .poll(async () => JSON.stringify(await savedBlocks(id)))
      .toMatch(/"format":\s?1/);
    await expect(linkWindow(page)).toHaveCount(0);
  });

  test("the same selection opens the same link window, whichever way it was made", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "ida-y-vuelta", "guest");
    const { id } = await savePost({ authorId: guest.id, body: alfaAndBeta });
    await openPost(page, id);
    // Away from the window's edge, where dragging scrolls the page.
    await text(page).evaluate((element) => element.scrollIntoView());
    const line = (await text(page).getByRole("paragraph").boundingBox())!;
    const link = (await text(page)
      .getByRole("link", { name: "la primera nota" })
      .boundingBox())!;
    const y = line.y + 12;
    const start = line.x + 1;
    const end = link.x + link.width - 1;

    for (const [from, to] of [
      [start, end],
      [end, start],
    ] as const) {
      await page.mouse.move(from, y);
      await page.mouse.down();
      await page.mouse.move(to, y, { steps: 5 });
      await page.mouse.up();
      await page.keyboard.press("ControlOrMeta+k");
      await expect(linkWindow(page).getByLabel("Texto")).toHaveValue(
        "Ver la primera nota",
      );
      await expect(linkWindow(page).getByLabel("Dirección web")).toHaveValue(
        "",
      );
      await page.keyboard.press("Escape");
      await expect(linkWindow(page)).toHaveCount(0);
      await page.keyboard.press("ArrowRight");
    }
  });

  test("Escape in the Párrafo menu goes back to its button", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "cerrar-menu", "guest");
    const { id } = await savePost({ authorId: guest.id });
    await openPost(page, id);

    await button(page, "Párrafo").click();
    await expect(page.getByRole("menu")).toBeVisible();
    await page.keyboard.press("Escape");

    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(button(page, "Párrafo")).toBeFocused();
  });

  test("a text that can't be saved says so under the box", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "texto-malo", "guest");
    const { id } = await savePost({
      authorId: guest.id,
      body: {
        root: {
          type: "root",
          children: [
            ...textBody("Bien").root.children,
            // Half a number, which no list the editor writes starts at.
            { type: "list", listType: "number", start: 1.5, children: [] },
          ],
        },
      },
    });
    await openPost(page, id);

    await cursorAt(page, "end");
    await page.keyboard.type(" escrito");

    await expect(
      page.getByText(
        "El texto tiene algo que no se puede guardar. Deshaga lo último que pegó o escribió.",
      ),
    ).toBeVisible();
  });

  test("letters typed faster than the page draws them are all kept", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "muy-rapido", "guest");
    const { id } = await savePost({ authorId: guest.id });
    await openPost(page, id);
    await text(page).click();
    const alphabet = "abcdefghijklmnopqrstuvwxyz";

    await page.evaluate(async (letters) => {
      for (const letter of letters) {
        document.execCommand("insertText", false, letter);
        await new Promise((done) => setTimeout(done));
      }
    }, alphabet);

    await expect(text(page)).toHaveText(alphabet);
    await expect
      .poll(() => savedBlocks(id))
      .toEqual(textBody(alphabet).root.children);
  });

  test("Deshacer still works on opening the post again after its save", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "volver-y-deshacer", "guest");
    const { id } = await savePost({ authorId: guest.id, title: "Una nota" });
    await openPost(page, id);
    await text(page).click();
    await page.keyboard.press("ControlOrMeta+b");
    await page.keyboard.type("Fuerte");
    await page.keyboard.press("Enter");
    await expect
      .poll(async () => (await savedBlocks(id)).length, { timeout: 8000 })
      .toBe(2);
    await trail(page).getByRole("link", { name: "Notas" }).click();
    await expect(page).toHaveURL("/posts");

    await page.getByRole("link", { name: "Una nota" }).click();

    await expect(page).toHaveURL(`/posts/${id}/edit`);
    await expect(text(page)).toHaveText("Fuerte");
    await expect(button(page, "Deshacer")).toBeEnabled();
    await button(page, "Deshacer").click();
    await expect(text(page).getByRole("paragraph")).toHaveCount(1);
  });

  test("what is pasted from outside keeps only what the site shows", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "pegar", "guest");
    const { id } = await savePost({ authorId: guest.id });
    await openPost(page, id);
    await text(page).click();

    await paste(
      page,
      `<h1 style="text-align: center">El título</h1>
      <h2><div>En una caja</div></h2>
      <h2>Con lista<ul><li>Dentro</li></ul></h2>
      <p style="color: red; margin-left: 40px"><b>Fuerte</b>, <u>subrayado</u> y <i>suave</i></p>
      <blockquote><p>Una cita</p><p>en dos partes</p></blockquote>
      <blockquote>uno</blockquote><blockquote>dos</blockquote>
      <p><a href="https://aguas.test">Aguas</a>, <a href="javascript:alert(1)">truco</a> y <a href="mailto:a@aguas.test">correo</a></p>
      <p><a href="https://a b.test">roto</a></p>
      <ul><li>Uno<ul><li>Adentro</li></ul></li></ul>
      <table><tr><td>Celda</td></tr></table>
      <img src="https://aguas.test/foto.png" alt="Foto">`,
    );

    const words = (value: string, format = 0) => ({
      type: "text",
      text: value,
      format,
    });
    const plain = (value: string) => ({
      type: "paragraph",
      children: [words(value)],
    });
    const list = (...items: string[]) => ({
      type: "list",
      listType: "bullet",
      start: 1,
      children: items.map((item, index) => ({
        type: "listitem",
        value: index + 1,
        children: [words(item)],
      })),
    });
    await expect
      .poll(() => savedBlocks(id))
      .toEqual([
        { type: "heading", tag: "h2", children: [words("El título")] },
        { type: "heading", tag: "h2", children: [words("En una caja")] },
        { type: "heading", tag: "h2", children: [words("Con lista")] },
        list("Dentro"),
        {
          type: "paragraph",
          children: [
            words("Fuerte", 1),
            words(", subrayado y "),
            words("suave", 2),
          ],
        },
        plain("Una cita"),
        plain("en dos partes"),
        plain("uno"),
        plain("dos"),
        {
          type: "paragraph",
          children: [
            {
              type: "link",
              url: "https://aguas.test/",
              children: [words("Aguas")],
            },
            words(", truco y correo"),
          ],
        },
        plain("roto"),
        list("Uno", "Adentro"),
        plain("Celda"),
      ]);
    await page.reload();
    await expect(
      text(page).getByRole("heading", { name: "El título", level: 2 }),
    ).toBeVisible();
  });

  test("a list pasted from Word becomes a list", async ({ context, page }) => {
    const guest = await logInBrowser(context, "pegar-word", "guest");
    const { id } = await savePost({ authorId: guest.id });
    await openPost(page, id);
    await text(page).click();

    // A list as Word writes it: paragraphs, with the mark typed in a span of its own.
    const item = (
      place: "First" | "Middle" | "Last",
      mark: string,
      words: string,
      level = 1,
    ) =>
      `<p class="MsoListParagraphCxSp${place}" style="text-indent:-18.0pt;mso-list:l0 level${level} lfo1"><![if !supportLists]><span style="font-family:Symbol"><span style="mso-list:Ignore">${mark}<span style="font:7.0pt &quot;Times New Roman&quot;">&nbsp;&nbsp;&nbsp;&nbsp; </span></span></span><![endif]>${words}<o:p></o:p></p>`;
    await paste(
      page,
      `<html><head><meta name="Generator" content="Microsoft Word 15 (filtered medium)"></head><body>
      <p class="MsoNormal">Antes<o:p></o:p></p>
      ${item("First", "·", "Pan")}${item("Middle", "o", "Integral", 2)}${item("Last", "·", "Leche")}
      <p class="MsoNormal">Luego<o:p></o:p></p>
      ${item("First", "1.", "Abrir")}${item("Last", "2.", "Cerrar")}
      </body></html>`,
    );

    const words = (value: string) => [{ type: "text", text: value, format: 0 }];
    const list = (listType: "bullet" | "number", ...items: string[]) => ({
      type: "list",
      listType,
      start: 1,
      children: items.map((value, index) => ({
        type: "listitem",
        value: index + 1,
        children: words(value),
      })),
    });
    await expect
      .poll(() => savedBlocks(id))
      .toEqual([
        paragraph("Antes"),
        list("bullet", "Pan", "Integral", "Leche"),
        paragraph("Luego"),
        list("number", "Abrir", "Cerrar"),
      ]);
  });

  test("a link put over a selection with a card in it leaves the card whole", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "enlace-tarjeta", "guest");
    const { id } = await savePost({
      authorId: guest.id,
      body: bodyWith(
        paragraph("Antes"),
        quote("Una frase", "Un vecino"),
        paragraph("Después"),
      ),
    });
    await openPost(page, id);
    await cursorAt(page, "end");
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("ControlOrMeta+k");
    await linkWindow(page)
      .getByLabel("Dirección web")
      .fill("https://aguas.test");
    await page.keyboard.press("Enter");

    const linked = (value: string) => ({
      type: "paragraph",
      children: [
        {
          type: "link",
          url: "https://aguas.test/",
          children: [{ type: "text", text: value, format: 0 }],
        },
      ],
    });
    await expect
      .poll(() => savedBlocks(id))
      .toEqual([
        linked("Antes"),
        quote("Una frase", "Un vecino"),
        linked("Después"),
      ]);
  });

  test("a save moves neither the cursor nor what Deshacer remembers", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "cursor", "guest");
    const { id } = await savePost({
      authorId: guest.id,
      body: textBody("Agua en La Banda"),
    });
    await openPost(page, id);
    await expect(button(page, "Deshacer")).toBeDisabled();
    await cursorAt(page, "start");
    const refreshed = page.waitForResponse(
      (response) =>
        response.url().includes(`/posts/${id}/edit`) &&
        response.request().method() === "GET",
    );
    await page.keyboard.type("Sin ");
    await expect
      .poll(() => savedBlocks(id))
      .toEqual(textBody("Sin Agua en La Banda").root.children);
    await (await refreshed).finished();

    await page.keyboard.type("nada de ");
    await expect(text(page)).toHaveText("Sin nada de Agua en La Banda");
    await button(page, "Deshacer").click();
    await expect(text(page)).toHaveText("Sin Agua en La Banda");
    await button(page, "Deshacer").click();
    await expect(text(page)).toHaveText("Agua en La Banda");
    await button(page, "Rehacer").click();
    await expect(text(page)).toHaveText("Sin Agua en La Banda");
  });

  test("a click that only moves the cursor is not a change", async ({
    context,
    page,
  }) => {
    const admin = await logInBrowser(context, "solo-cursor", "admin");
    const { id } = await savePost({
      authorId: admin.id,
      title: "Publicada",
      summary: "La bajada",
      body: textBody("Agua en La Banda"),
      state: "published",
    });
    const saves: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "PATCH") saves.push(request.url());
    });
    await openPost(page, id);

    await cursorAt(page, "start");
    await text(page).getByText("Agua en La Banda").dblclick();
    await expect(button(page, "Descartar")).toBeDisabled();
    // Leaving the field sends at once what there is to save.
    await field(page, "Título").click();
    await expect(field(page, "Título")).toBeFocused();
    await trail(page).getByRole("link", { name: "Notas" }).click();
    await expect(page).toHaveURL("/posts");
    expect(saves).toEqual([]);
  });

  test("Descartar brings the published text back, and Deshacer can't undo it", async ({
    context,
    page,
  }) => {
    const admin = await logInBrowser(context, "descartar-texto", "admin");
    const { id } = await saveComplete(admin.id, {
      state: "published",
      body: textBody("Como se publicó"),
    });
    await openPost(page, id);
    await cursorAt(page, "end");
    await page.keyboard.type(", y algo más");
    await expect(page.getByText("Con cambios")).toBeVisible();

    await button(page, "Descartar").click();

    await expect(text(page)).toHaveText("Como se publicó");
    await expect(page.getByText("Publicada", { exact: true })).toBeVisible();
    await expect(button(page.getByRole("main"), "Deshacer")).toBeDisabled();
    await expect(button(page, "Descartar")).toBeDisabled();
    expect(await savedBlocks(id)).toEqual(
      textBody("Como se publicó").root.children,
    );
    await cursorAt(page, "end");
    await page.keyboard.type(" ayer");
    await expect
      .poll(() => savedBlocks(id))
      .toEqual(textBody("Como se publicó ayer").root.children);
  });

  test("Back brings the text back alive: its cards, Enter, Deshacer and the shortcuts work", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "volver-texto", "guest");
    const { id } = await savePost({ authorId: guest.id });
    await openPost(page, id);
    await text(page).click();
    await page.keyboard.type("Antes de salir");
    await insertCard(page, "Cita");
    await page.keyboard.type("Una frase");
    await expect
      .poll(() => savedBlocks(id), { timeout: 8000 })
      .toEqual([paragraph("Antes de salir"), quote("Una frase"), paragraph()]);
    await trail(page).getByRole("link", { name: "Notas" }).click();
    await expect(page).toHaveURL("/posts");

    await page.goBack();
    await expect(page).toHaveURL(`/posts/${id}/edit`);
    await expect(button(page, "Deshacer")).toBeEnabled();
    await field(page, "Quién lo dijo").fill("Un vecino");
    await expect(field(page, "Quién lo dijo")).toHaveValue("Un vecino");
    await button(page, "Deshacer").click();
    await expect(field(page, "Quién lo dijo")).toHaveValue("");
    await button(page, "Deshacer").click();
    await expect(field(page, "Frase")).toHaveValue("");
    await cursorAt(page, "end");
    await page.keyboard.press("Enter");
    await page.keyboard.type("## Al volver");
    await expect(
      text(page).getByRole("heading", { name: "Al volver" }),
    ).toBeVisible();
    await expect
      .poll(async () => (await savedBlocks(id)).map(({ type }) => type), {
        timeout: 8000,
      })
      .toEqual(["paragraph", "heading", "quote-card", "paragraph"]);
  });

  test("the link window and the Párrafo menu left open are closed on coming back", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "sin-cerrar", "guest");
    const { id } = await savePost({ authorId: guest.id, title: "Una nota" });
    await page.goto("/posts");
    await page.getByRole("link", { name: "Una nota" }).click();
    await expect(page).toHaveURL(`/posts/${id}/edit`);

    await button(page, "Enlace (Ctrl+K)").click();
    await expect(linkWindow(page)).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL("/posts");
    await page.goForward();
    await expect(page).toHaveURL(`/posts/${id}/edit`);
    await expect(button(page, "Párrafo")).toBeVisible();
    await expect(linkWindow(page)).toHaveCount(0);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await expect(text(page)).toBeFocused();
    await button(page, "Enlace (Ctrl+K)").click();
    await expect(linkWindow(page).getByLabel("Texto")).toBeFocused();
    await page.keyboard.press("Escape");

    await button(page, "Párrafo").click();
    await expect(page.getByRole("menu")).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL("/posts");
    await page.goForward();
    await expect(page).toHaveURL(`/posts/${id}/edit`);
    await expect(button(page, "Párrafo")).toBeVisible();
    await expect(page.getByRole("menu")).toHaveCount(0);
  });

  test("a text changed somewhere else shows on opening the post again", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "texto-de-otra-parte", "guest");
    const { id } = await savePost({
      authorId: guest.id,
      title: "Una nota",
      body: textBody("Desde aquí"),
    });
    await openPost(page, id);
    await expect(text(page)).toHaveText("Desde aquí");
    await trail(page).getByRole("link", { name: "Notas" }).click();
    await expect(page).toHaveURL("/posts");

    await db.update(posts).set({ body: textBody("Desde otra parte") });
    await page.getByRole("link", { name: "Una nota" }).click();

    await expect(page).toHaveURL(`/posts/${id}/edit`);
    await expect(text(page)).toHaveText("Desde otra parte");
  });

  test("the toolbar stays in view along a long text without covering the cursor, and the arrow keys go through it", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "barra-fija", "guest");
    const paragraphs = Array.from({ length: 60 }, (_, i) => `Párrafo ${i}.`);
    const { id } = await savePost({
      authorId: guest.id,
      body: textBody(...paragraphs),
    });
    await openPost(page, id);

    await text(page).getByText("Párrafo 59.").click();
    await expect(button(page, "Negrita")).toBeInViewport();
    await expect(field(page, "Título")).not.toBeInViewport();

    // Going up, the page scrolls before the cursor gets under the toolbar.
    const toolbar = page.getByRole("toolbar", { name: "Formato del texto" });
    for (let line = 0; line < 30; line++) {
      await page.keyboard.press("ArrowUp");
      const cursor = await page.evaluate(
        () => getSelection()!.getRangeAt(0).getBoundingClientRect().top,
      );
      const { y, height } = (await toolbar.boundingBox())!;
      expect(cursor).toBeGreaterThanOrEqual(y + height);
    }

    await field(page, "Epígrafe").click();
    await page.keyboard.press("Tab");
    await expect(button(page, "Párrafo")).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(button(page, "Negrita")).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expect(button(page, "Rehacer")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(text(page)).toBeFocused();
  });

  // By Insertar, whose menu gives the focus to the new card's first field.
  async function insertCard(page: Page, name: string) {
    await button(page, "Insertar").click();
    await page.getByRole("menuitem", { name, exact: true }).click();
    await closedMenu(page);
  }

  // Hidden too: behind a window the menu is out of reach while it still closes, and takes the focus at its end.
  function closedMenu(page: Page) {
    return expect(page.getByRole("menu", { includeHidden: true })).toHaveCount(
      0,
    );
  }

  function card(page: Page, name: string) {
    return text(page).getByRole("group", { name, exact: true });
  }

  const quote = (words = "", author = "") => ({
    type: "quote-card" as const,
    text: words,
    author,
  });
  const question = (words = "") => ({ type: "question" as const, text: words });
  const embed = (url = "") => ({ type: "embed" as const, url });
  const paragraph = (...words: string[]) => ({
    type: "paragraph" as const,
    children: words.map((value) => ({
      type: "text" as const,
      text: value,
      format: 0,
    })),
  });
  const bodyWith = (...children: PostBody["root"]["children"]): PostBody => ({
    root: { type: "root", children },
  });

  test("the three cards are inserted and filled in, and a reload keeps them", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "tarjetas", "guest");
    const { id } = await savePost({
      authorId: guest.id,
      body: textBody("Antes después"),
    });
    await openPost(page, id);
    await cursorAt(page, "start");
    for (let letter = 0; letter < 5; letter++) {
      await page.keyboard.press("ArrowRight");
    }

    await insertCard(page, "Cita");
    await expect(field(page, "Frase")).toBeFocused();
    await page.keyboard.type("El caño es viejo.");
    await page.keyboard.press("Tab");
    await expect(field(page, "Quién lo dijo")).toBeFocused();
    await page.keyboard.type("Jefe de obra");
    // The next one goes after the card someone is in.
    await insertCard(page, "Pregunta");
    await expect(field(page, "Pregunta")).toBeFocused();
    await page.keyboard.type("¿Cuándo vuelve el agua?");
    await insertCard(page, "Video o red social");
    await expect(field(page, "Enlace")).toBeFocused();
    await page.keyboard.type("https://www.youtube.com/watch?v=Xb3c8kQ");

    const video = card(page, "Video o red social");
    await expect(video.getByText("YouTube", { exact: true })).toBeVisible();
    const link = video.getByRole("link", { name: "Ver" });
    await expect(link).toHaveAttribute(
      "href",
      "https://www.youtube.com/watch?v=Xb3c8kQ",
    );
    await expect(link).toHaveAttribute("target", "_blank");
    await expect
      .poll(() => savedBlocks(id))
      .toEqual([
        paragraph("Antes"),
        quote("El caño es viejo.", "Jefe de obra"),
        question("¿Cuándo vuelve el agua?"),
        embed("https://www.youtube.com/watch?v=Xb3c8kQ"),
        paragraph(" después"),
      ]);

    await page.reload();
    await expect(field(page, "Frase")).toHaveValue("El caño es viejo.");
    await expect(field(page, "Quién lo dijo")).toHaveValue("Jefe de obra");
    await expect(field(page, "Pregunta")).toHaveValue(
      "¿Cuándo vuelve el agua?",
    );
    await expect(field(page, "Enlace")).toHaveValue(
      "https://www.youtube.com/watch?v=Xb3c8kQ",
    );

    await button(page, "Quitar pregunta").click();
    await expect(card(page, "Pregunta")).toHaveCount(0);
    await expect(text(page)).toBeFocused();
    await expect.poll(async () => (await savedBlocks(id)).length).toBe(4);
  });

  test("an incomplete card is saved, says what is missing and blocks Publicar", async ({
    context,
    page,
  }) => {
    const admin = await logInBrowser(context, "incompletas", "admin");
    const { id } = await saveComplete(admin.id, { body: textBody("Uno") });
    await openPost(page, id);
    const publish = button(page, "Publicar");
    const item = page
      .getByRole("complementary")
      .getByRole("button", { name: /^Fotos y citas del texto completas/ });
    await expect(publish).toBeEnabled();
    await expect(item).toContainText("(listo)");
    await cursorAt(page, "end");

    await insertCard(page, "Cita");
    await expect(publish).toBeDisabled();
    await expect(item).toContainText("(falta)");
    // Nothing is said before the field is left.
    await expect(field(page, "Frase")).toBeFocused();
    await expect(page.getByText("Falta la frase.")).toHaveCount(0);
    await page.keyboard.press("Tab");
    await expect(page.getByText("Falta la frase.")).toBeVisible();
    await expect(field(page, "Frase")).toHaveAccessibleDescription(
      "Falta la frase.",
    );
    await expect(page.getByText("Falta quién lo dijo.")).toHaveCount(0);
    await insertCard(page, "Pregunta");
    await expect(page.getByText("Falta quién lo dijo.")).toBeVisible();
    await insertCard(page, "Video o red social");
    await expect(page.getByText("Falta la pregunta.")).toBeVisible();
    await field(page, "Enlace").fill("https://www.tiktok.com/@a/video/731");
    await field(page, "Título").click();
    await expect(
      page.getByText("Pegue un enlace de YouTube, Instagram, X o Facebook."),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Ver", exact: true }),
    ).toHaveCount(0);
    await expect
      .poll(() => savedBlocks(id))
      .toEqual([
        paragraph("Uno"),
        quote(),
        question(),
        embed("https://www.tiktok.com/@a/video/731"),
        paragraph(),
      ]);

    // The panel leads to what the first one misses, one after another.
    await item.click();
    await expect(field(page, "Frase")).toBeFocused();
    await page.keyboard.type("Es viejo.");
    await expect(page.getByText("Falta la frase.")).toHaveCount(0);
    await item.click();
    await expect(field(page, "Quién lo dijo")).toBeFocused();
    await page.keyboard.type("Un vecino");
    await item.click();
    await expect(field(page, "Pregunta")).toBeFocused();
    await page.keyboard.type("¿Y el agua?");
    await item.click();
    await expect(field(page, "Enlace")).toBeFocused();
    await field(page, "Enlace").fill("https://x.com/municipio/status/731");
    await expect(item).toContainText("(listo)");
    await item.click();
    await expect(text(page)).toBeFocused();

    await publish.click();
    await expect(page.getByText("Publicada", { exact: true })).toBeVisible();
    expect(await publishedTitles(id)).toHaveLength(1);
  });

  test("on a phone the panel leads to the card that is not complete", async ({
    context,
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const guest = await logInBrowser(context, "tarjeta-telefono", "guest");
    const { id } = await savePost({
      authorId: guest.id,
      body: bodyWith(
        quote("Es viejo.", "Un vecino"),
        quote("Sin autor"),
        paragraph(),
      ),
    });
    await page.goto(`/posts/${id}/edit`);

    await page.getByRole("button", { name: "Sin categorías Faltan 5" }).click();
    const panel = page.getByRole("dialog", { name: "Detalles de la nota" });
    await panel
      .getByRole("button", { name: /^Fotos y citas del texto completas/ })
      .click();

    await expect(panel).toHaveCount(0);
    await expect(field(page, "Quién lo dijo").nth(1)).toBeFocused();
  });

  test("a card is moved by cutting and pasting it, and never lands inside a line or a list", async ({
    context,
    page,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const guest = await logInBrowser(context, "mover-tarjeta", "guest");
    const words = (value: string) => paragraph(value).children;
    const list = (...items: string[]) => ({
      type: "list" as const,
      listType: "bullet" as const,
      start: 1,
      children: items.map((item, index) => ({
        type: "listitem" as const,
        value: index + 1,
        children: words(item),
      })),
    });
    const heading = (value: string) => ({
      type: "heading" as const,
      tag: "h2" as const,
      children: words(value),
    });
    const { id } = await savePost({
      authorId: guest.id,
      body: bodyWith(
        question("¿Y el agua?"),
        paragraph("Agua"),
        heading("Barrio"),
        list("Uno", "Dos"),
      ),
    });
    await openPost(page, id);

    // Its name is not a control: a click there selects the card.
    await card(page, "Pregunta").getByText("Pregunta").click();
    await page.keyboard.press("ControlOrMeta+x");
    await expect(card(page, "Pregunta")).toHaveCount(0);
    for (const line of ["Agua", "Barrio", "Uno"]) {
      await text(page)
        .getByText(line, { exact: true })
        .click({ position: { x: 1, y: 12 } });
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("ControlOrMeta+v");
    }

    await expect(card(page, "Pregunta")).toHaveCount(3);
    await expect
      .poll(() => savedBlocks(id))
      .toEqual([
        paragraph("A"),
        question("¿Y el agua?"),
        paragraph("gua"),
        heading("B"),
        question("¿Y el agua?"),
        heading("arrio"),
        list("U"),
        question("¿Y el agua?"),
        list("no", "Dos"),
      ]);
  });

  test("the keyboard goes in and out of a card", async ({ context, page }) => {
    const guest = await logInBrowser(context, "teclado", "guest");
    const { id } = await savePost({
      authorId: guest.id,
      body: bodyWith(
        paragraph("Antes"),
        quote("Una frase", "Un vecino"),
        paragraph("Después"),
      ),
    });
    await openPost(page, id);
    await cursorAt(page, "end");

    await page.keyboard.press("ArrowDown");
    await expect(card(page, "Cita")).toHaveAttribute("data-selected");
    await page.keyboard.press("Enter");
    await expect(field(page, "Frase")).toBeFocused();
    // Keys that mean something in the text belong to the field here.
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("ControlOrMeta+b");
    await page.keyboard.press("Backspace");
    await expect(field(page, "Frase")).toHaveValue("");
    await page.keyboard.type("Otra");
    await page.keyboard.press("Enter");
    await page.keyboard.type("## más");
    await expect(field(page, "Frase")).toHaveValue("Otra\n## más");

    await page.keyboard.press("Escape");
    await expect(text(page)).toBeFocused();
    await expect(card(page, "Cita")).toHaveAttribute("data-selected");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.type("Y ");
    await expect
      .poll(() => savedBlocks(id))
      .toEqual([
        paragraph("Antes"),
        quote("Otra\n## más", "Un vecino"),
        paragraph("Y Después"),
      ]);

    // On a button too: Tab goes through the card, and Enter takes it away.
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Shift+Tab");
    await expect(button(page, "Quitar cita")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(card(page, "Cita")).toHaveCount(0);
    await expect
      .poll(() => savedBlocks(id))
      .toEqual([paragraph("Antes"), paragraph("Y Después")]);
  });

  test("Deshacer undoes the words of a card, its insertion and its removal", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "deshacer-tarjeta", "guest");
    const { id } = await savePost({
      authorId: guest.id,
      body: textBody("Uno"),
    });
    await openPost(page, id);
    await cursorAt(page, "end");
    await insertCard(page, "Pregunta");
    await page.keyboard.type("¿Llueve?");
    await expect(field(page, "Pregunta")).toHaveValue("¿Llueve?");

    // Typed in one go, undone in one go.
    await page.keyboard.press("ControlOrMeta+z");
    await expect(field(page, "Pregunta")).toHaveValue("");
    await expect(field(page, "Pregunta")).toBeFocused();
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await expect(field(page, "Pregunta")).toHaveValue("¿Llueve?");
    await expect
      .poll(() => savedBlocks(id))
      .toEqual([paragraph("Uno"), question("¿Llueve?"), paragraph()]);
    // In the middle too, the cursor stays where it is.
    for (let letter = 0; letter < 8; letter++) {
      await page.keyboard.press("ArrowLeft");
    }
    await page.keyboard.type("Hoy ");
    await expect(field(page, "Pregunta")).toHaveValue("Hoy ¿Llueve?");

    await button(page, "Quitar pregunta").click();
    await expect(card(page, "Pregunta")).toHaveCount(0);
    await page.keyboard.press("ControlOrMeta+z");
    await expect(field(page, "Pregunta")).toHaveValue("Hoy ¿Llueve?");
    for (let step = 0; step < 3; step++) {
      await button(page, "Deshacer").click();
    }
    await expect(card(page, "Pregunta")).toHaveCount(0);
    await expect(text(page)).toHaveText("Uno");
    await expect(button(page, "Deshacer")).toBeDisabled();

    // With the card goes the field that had the focus, and the text gets it.
    await insertCard(page, "Pregunta");
    await expect(field(page, "Pregunta")).toBeFocused();
    await page.keyboard.press("ControlOrMeta+z");
    await expect(card(page, "Pregunta")).toHaveCount(0);
    await expect(text(page)).toBeFocused();
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await expect(card(page, "Pregunta")).toHaveCount(1);
  });

  test("a text that was only a card can still be written and saved", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "solo-tarjeta", "guest");
    const { id } = await savePost({
      authorId: guest.id,
      body: bodyWith(question("¿Llueve?")),
    });
    await openPost(page, id);

    // Under a last card a click opens a line.
    const { width, height } = (await text(page).boundingBox())!;
    await text(page).click({ position: { x: width / 2, y: height - 8 } });
    await page.keyboard.type("Debajo");
    await expect
      .poll(() => savedBlocks(id))
      .toEqual([question("¿Llueve?"), paragraph("Debajo")]);
    // Over a first one, the arrow keys do.
    await card(page, "Pregunta").getByText("Pregunta").click();
    await page.keyboard.press("ArrowUp");
    await page.keyboard.type("Encima");
    await expect
      .poll(() => savedBlocks(id))
      .toEqual([
        paragraph("Encima"),
        question("¿Llueve?"),
        paragraph("Debajo"),
      ]);
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("Backspace");
    await expect.poll(() => savedBlocks(id)).toEqual([paragraph()]);
    await page.keyboard.type("De nuevo");
    await expect.poll(() => savedBlocks(id)).toEqual([paragraph("De nuevo")]);
  });

  test("the cards copied to another program keep their words apart", async ({
    context,
    page,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const guest = await logInBrowser(context, "copiar-tarjeta", "guest");
    const { id } = await savePost({
      authorId: guest.id,
      body: bodyWith(
        paragraph("Antes"),
        quote("Una frase", "Un vecino"),
        question("¿Llueve?"),
        paragraph("Después"),
      ),
    });
    await openPost(page, id);
    await cursorAt(page, "end");
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("ControlOrMeta+c");

    const copied = await page.evaluate(async () => {
      const [item] = await navigator.clipboard.read();
      const read = async (type: string) => (await item!.getType(type)).text();
      return { plain: await read("text/plain"), html: await read("text/html") };
    });
    expect(copied.plain.split(/\n+/)).toEqual([
      "Antes",
      "Una frase",
      "Un vecino",
      "¿Llueve?",
      "Después",
    ]);
    // Without the editor's own format, as another program gives it back.
    await page.keyboard.press("Backspace");
    await paste(page, copied.html);
    await expect(text(page).getByRole("paragraph")).toHaveText([
      "Antes",
      "Una frase",
      "Un vecino",
      "¿Llueve?",
      "Después",
    ]);
  });

  test("one key never deletes a card with its words: the first selects it", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "borrar-tarjeta", "guest");
    const { id } = await savePost({
      authorId: guest.id,
      body: bodyWith(
        paragraph("Antes"),
        question("¿Llueve?"),
        paragraph("Después"),
      ),
    });
    await openPost(page, id);
    const line = (words: string) =>
      text(page).getByRole("paragraph").filter({ hasText: words });

    for (const [words, x, key] of [
      ["Después", 0, "Backspace"],
      ["Después", 0, "Alt+Backspace"],
      ["Después", 0, "ControlOrMeta+Backspace"],
      ["Antes", 300, "Delete"],
    ] as const) {
      await line(words).click({ position: { x, y: 12 } });
      await expect(card(page, "Pregunta")).not.toHaveAttribute("data-selected");
      await page.keyboard.press(key);
      await expect(card(page, "Pregunta")).toHaveAttribute("data-selected");
      await expect(field(page, "Pregunta")).toHaveValue("¿Llueve?");
    }
    await expect(
      page.getByText(
        "Tarjeta seleccionada: Pregunta. Enter para editarla, Suprimir para quitarla.",
      ),
    ).toBeAttached();
    // Away from the card, the keys delete words as always.
    await line("Después").click({ position: { x: 300, y: 12 } });
    await page.keyboard.press("Backspace");
    await expect(line("Despué")).toHaveText("Despué");

    await card(page, "Pregunta").getByText("Pregunta").click();
    await page.keyboard.press("Backspace");
    await expect(card(page, "Pregunta")).toHaveCount(0);
    await expect
      .poll(() => savedBlocks(id))
      .toEqual([paragraph("Antes"), paragraph("Despué")]);
  });

  test("the words of a field can't be dragged out of their card", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "arrastrar", "guest");
    const { id } = await savePost({
      authorId: guest.id,
      body: bodyWith(question("Llueve"), paragraph("Después")),
    });
    await openPost(page, id);
    await field(page, "Pregunta").click();
    await page.keyboard.press("ControlOrMeta+a");

    const from = (await field(page, "Pregunta").boundingBox())!;
    const to = (await text(page).getByText("Después").boundingBox())!;
    await page.mouse.move(from.x + 30, from.y + 16);
    await page.mouse.down();
    // On a Mac, moving at once selects words instead of dragging them.
    await page.waitForTimeout(200);
    await page.mouse.move(from.x + 40, from.y + 20, { steps: 5 });
    await page.mouse.move(to.x + 20, to.y + 12, { steps: 10 });
    await page.mouse.up();

    await expect(field(page, "Pregunta")).toHaveValue("Llueve");
    await expect(text(page).getByText("Después")).toHaveText("Después");
  });

  test("what is pasted with a card selected goes under it", async ({
    context,
    page,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const guest = await logInBrowser(context, "pegar-en-tarjeta", "guest");
    const { id } = await savePost({
      authorId: guest.id,
      body: bodyWith(question("¿Llueve?"), paragraph("Después")),
    });
    await openPost(page, id);

    await page.evaluate(() => navigator.clipboard.writeText("pegado"));
    await card(page, "Pregunta").getByText("Pregunta").click();
    await page.keyboard.press("ControlOrMeta+v");
    await expect
      .poll(() => savedBlocks(id))
      .toEqual([
        question("¿Llueve?"),
        paragraph("pegado"),
        paragraph("Después"),
      ]);

    // Reached with the arrows, and a card pasted on a card.
    await text(page).getByText("pegado").click();
    await page.keyboard.press("ArrowUp");
    await expect(card(page, "Pregunta")).toHaveAttribute("data-selected");
    await page.keyboard.press("ControlOrMeta+c");
    await page.keyboard.press("ControlOrMeta+v");
    await expect
      .poll(() => savedBlocks(id))
      .toEqual([
        question("¿Llueve?"),
        question("¿Llueve?"),
        paragraph("pegado"),
        paragraph("Después"),
      ]);
  });

  test("a card that comes back still says what it misses, and a window left says nothing", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "linea-roja", "guest");
    const { id } = await savePost({ authorId: guest.id });
    await openPost(page, id);
    await text(page).click();
    await insertCard(page, "Pregunta");
    const missing = page.getByText("Falta la pregunta.");

    // Going to another window: the field loses the focus and is still the active one.
    await field(page, "Pregunta").evaluate((input) =>
      input.dispatchEvent(new FocusEvent("focusout", { bubbles: true })),
    );
    await page.keyboard.type("a");
    await page.keyboard.press("Backspace");
    await expect(field(page, "Pregunta")).toHaveValue("");
    await expect(missing).toHaveCount(0);
    await field(page, "Título").click();
    await expect(missing).toBeVisible();

    await button(page, "Quitar pregunta").click();
    await expect(missing).toHaveCount(0);
    await button(page, "Deshacer").click();
    await expect(missing).toBeVisible();
    await expect
      .poll(() => savedBlocks(id), { timeout: 8000 })
      .toEqual([question(), paragraph()]);
    await trail(page).getByRole("link", { name: "Notas" }).click();
    await expect(page).toHaveURL("/posts");
    await page.goBack();
    await expect(missing).toBeVisible();
    await page.reload();
    await expect(missing).toBeVisible();
  });

  test("with a card selected, what formats the text is off", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "barra-tarjeta", "guest");
    const { id } = await savePost({
      authorId: guest.id,
      body: bodyWith(question("¿Llueve?"), paragraph("Después")),
    });
    await openPost(page, id);
    const names = [
      "Párrafo",
      "Negrita",
      "Cursiva",
      "Enlace (Ctrl+K)",
      "Lista",
      "Lista numerada",
    ];

    await field(page, "Pregunta").click();
    for (const name of names) {
      await expect(button(page, name)).toBeDisabled();
    }
    await expect(button(page, "Insertar")).toBeEnabled();
    await text(page).getByText("Después").click();
    for (const name of names) {
      await expect(button(page, name)).toBeEnabled();
    }
  });

  test.describe("the Foto card", () => {
    const picture = (page: Page, alt: string) =>
      card(page, "Foto").getByRole("img", { name: alt, exact: true });
    const caption = (page: Page) =>
      card(page, "Foto").getByRole("textbox", { name: "Epígrafe" });

    // The photo and the caption of every Foto card, as the database holds them.
    async function savedPhotos(id: number) {
      const cards = (await savedBlocks(id)).filter(
        (block) => block.type === "photo",
      );
      const rows = await db.query.images.findMany({
        columns: { id: true, alt: true },
      });
      return cards.map(({ imageId, caption }) => [
        rows.find((row) => row.id === imageId)?.alt ?? null,
        caption,
      ]);
    }

    async function upload(page: Page, alt: string) {
      await pickFile(page, "Elegir archivo", await jpeg("zanja.jpg"));
      await field(page, "Descripción").fill(alt);
      await button(page, "Guardar").click();
      await expect(photoWindow(page)).toHaveCount(0, { timeout: 15_000 });
    }

    test("is added with its photo, which changes without losing the caption, and a reload keeps it", async ({
      context,
      page,
    }) => {
      const guest = await logInBrowser(context, "foto-en-texto", "guest");
      const { id } = await savePost({
        authorId: guest.id,
        body: textBody("Antes después"),
      });
      await openPost(page, id);
      await cursorAt(page, "start");
      for (let letter = 0; letter < 5; letter++) {
        await page.keyboard.press("ArrowRight");
      }

      // Without a photo there is no card.
      await insertCard(page, "Foto");
      await button(page, "Cancelar").click();
      await expect(photoWindow(page)).toHaveCount(0);
      await expect(text(page)).toBeFocused();
      await expect(card(page, "Foto")).toHaveCount(0);

      await insertCard(page, "Foto");
      await expect(button(page, "Elegir archivo")).toBeFocused();
      await upload(page, "La zanja");
      await expect(picture(page, "La zanja")).toBeVisible();
      await expect(caption(page)).toBeFocused();
      await expect(caption(page)).toBeInViewport({ ratio: 1 });
      const captioned = "Las cuadrillas, el martes.";
      await page.keyboard.type(captioned);
      await expect
        .poll(() => savedBlocks(id))
        .toEqual([
          paragraph("Antes"),
          {
            type: "photo",
            imageId: expect.any(Number),
            caption: captioned,
          },
          paragraph(" después"),
        ]);
      expect(await savedPhotos(id)).toEqual([["La zanja", captioned]]);

      await page.reload();
      await expect(picture(page, "La zanja")).toBeVisible();
      await expect(caption(page)).toHaveValue(captioned);

      const change = card(page, "Foto").getByRole("button", {
        name: "Cambiar",
      });
      await change.click();
      await button(page, "Cancelar").click();
      await expect(change).toBeFocused();
      await change.click();
      await upload(page, "Los camiones");
      await expect(picture(page, "Los camiones")).toBeVisible();
      await expect(change).toBeFocused();
      await expect
        .poll(() => savedPhotos(id))
        .toEqual([["Los camiones", captioned]]);

      await button(page, "Deshacer").click();
      await expect(picture(page, "La zanja")).toBeVisible();
      await expect(caption(page)).toHaveValue(captioned);
      await expect
        .poll(() => savedPhotos(id))
        .toEqual([["La zanja", captioned]]);
    });

    test("its window, opened with the keyboard, takes the focus", async ({
      context,
      page,
    }) => {
      const guest = await logInBrowser(context, "foto-con-teclado", "guest");
      const { id } = await savePost({ authorId: guest.id });
      await openPost(page, id);

      await button(page, "Insertar").press("Enter");
      await page
        .getByRole("menuitem", { name: "Foto", exact: true })
        .press("Enter");
      await closedMenu(page);
      await expect(button(page, "Elegir archivo")).toBeFocused();

      await page.keyboard.press("Escape");
      await expect(text(page)).toBeFocused();
      // Without a photo picked, the menu gives the focus back to its button.
      await button(page, "Insertar").press("Enter");
      await page.keyboard.press("Escape");
      await expect(button(page, "Insertar")).toBeFocused();
    });

    test("without its photo it blocks Publicar and says so, and the panel leads to it", async ({
      context,
      page,
    }) => {
      const admin = await logInBrowser(context, "sin-foto", "admin");
      const { id } = await saveComplete(admin.id, {
        body: photoBody(null, "La zanja"),
      });
      await openPost(page, id);
      const publish = button(page, "Publicar");
      const item = page
        .getByRole("complementary")
        .getByRole("button", { name: /^Fotos y citas del texto completas/ });
      const add = button(page, "Agregar foto");
      await expect(add).toHaveAccessibleDescription("Falta la foto.");
      await expect(publish).toBeDisabled();
      await expect(item).toContainText("(falta)");

      await item.click();
      await expect(add).toBeFocused();
      await page.keyboard.press("Enter");
      await upload(page, "La avenida");
      await expect(picture(page, "La avenida")).toBeVisible();
      await expect(caption(page)).toHaveValue("La zanja");
      await expect(item).toContainText("(listo)");

      const tooLong =
        "El epígrafe de una foto puede tener hasta 300 caracteres.";
      await caption(page).fill("a".repeat(301));
      await field(page, "Título").click();
      await expect(caption(page)).toHaveAccessibleDescription(tooLong);
      await expect(item).toContainText("(falta)");
      await item.click();
      await expect(caption(page)).toBeFocused();
      await caption(page).fill("a".repeat(300));
      await expect(page.getByText(tooLong)).toHaveCount(0);

      await publish.click();
      await expect(page.getByText("Publicada", { exact: true })).toBeVisible();
      expect(await publishedTitles(id)).toHaveLength(1);
    });

    test("a photo deleted meanwhile leaves its card, says so, and the rest of the text is saved", async ({
      context,
      page,
    }) => {
      const guest = await logInBrowser(context, "foto-borrada", "guest");
      const { id: imageId } = await saveImage({ alt: "La zanja" });
      const { root } = photoBody(imageId, "El martes");
      const { id } = await savePost({
        authorId: guest.id,
        body: bodyWith(paragraph("Antes"), ...root.children),
      });
      await openPost(page, id);
      await expect(picture(page, "La zanja")).toBeVisible();
      await db.delete(images).where(eq(images.id, imageId));

      await cursorAt(page, "end");
      await page.keyboard.type(" uno");
      await expect(
        page
          .getByText("Una foto del texto ya no existe. Agréguela de nuevo.")
          .first(),
      ).toBeVisible();
      await expect(button(page, "Agregar foto")).toHaveAccessibleDescription(
        "Falta la foto.",
      );

      await expect
        .poll(() => savedBlocks(id))
        .toEqual([
          paragraph("Antes uno"),
          { type: "photo", imageId: null, caption: "El martes" },
        ]);
    });

    test("saved after Descartar brought another text, it says that it was not added", async ({
      context,
      page,
    }) => {
      const admin = await logInBrowser(context, "foto-descartada", "admin");
      const { id: imageId } = await saveImage({ alt: "La zanja" });
      const { id } = await saveComplete(admin.id, {
        state: "changes",
        body: photoBody(imageId, "El martes"),
        published: { body: photoBody(imageId, "Lo publicado") },
      });
      await page.clock.install();
      await openPost(page, id);
      const { sent, answer } = await holdActions(page, `/posts/${id}/edit`);

      await button(page, "Descartar").click();
      await expect.poll(sent).toBe(1);
      // From here the page no longer waits for it.
      await page.clock.fastForward(30_000);
      await card(page, "Foto").getByRole("button", { name: "Cambiar" }).click();
      await pickFile(page, "Elegir archivo", await jpeg("otra.jpg"));
      await field(page, "Descripción").fill("Otra");
      answer();
      await expect(page.getByText("Cambios descartados")).toBeVisible();
      await button(page, "Guardar").click();
      await expect(photoWindow(page)).toHaveCount(0, { timeout: 15_000 });

      await expect(
        page
          .getByText(
            "El texto cambió y la foto no se agregó. Agréguela de nuevo.",
          )
          .first(),
      ).toBeVisible();
      await expect(caption(page)).toHaveValue("Lo publicado");
      await expect(picture(page, "La zanja")).toBeVisible();
    });

    test("a photo refused by the save that ends after leaving is out of its card on coming back", async ({
      context,
      page,
    }) => {
      const guest = await logInBrowser(context, "foto-al-irse", "guest");
      const { id: imageId } = await saveImage({ alt: "La zanja" });
      const { id } = await savePost({
        authorId: guest.id,
        title: "Una nota",
        body: photoBody(imageId, "El martes"),
      });
      await page.goto("/posts");
      await page.getByRole("link", { name: "Una nota" }).click();
      await expect(caption(page)).toBeEnabled();
      await db.delete(images).where(eq(images.id, imageId));
      await caption(page).fill("El miércoles");
      await page.goBack();
      await expect(page).toHaveURL("/posts");
      await expect
        .poll(() => savedPhotos(id))
        .toEqual([[null, "El miércoles"]]);

      await page.goForward();
      await expect(page).toHaveURL(`/posts/${id}/edit`);
      await expect(button(page, "Agregar foto")).toBeVisible();
      await expect(caption(page)).toHaveValue("El miércoles");
      await caption(page).fill("El jueves");
      await expect.poll(() => savedPhotos(id)).toEqual([[null, "El jueves"]]);
    });

    test("pasted in another post it brings its photo, and so does Descartar", async ({
      context,
      page,
    }) => {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      const admin = await logInBrowser(context, "pegar-foto", "admin");
      const { id: imageId } = await saveImage({ alt: "La zanja" });
      const { id: from } = await savePost({
        authorId: admin.id,
        body: photoBody(imageId, "El martes"),
      });
      const { id } = await saveComplete(admin.id, {
        state: "published",
        body: textBody("Uno"),
        published: { body: photoBody(imageId, "Lo publicado") },
      });
      await openPost(page, from);
      await card(page, "Foto").getByText("Foto", { exact: true }).click();
      await page.keyboard.press("ControlOrMeta+c");

      await openPost(page, id);
      await cursorAt(page, "end");
      await page.keyboard.press("ControlOrMeta+v");
      await expect(picture(page, "La zanja")).toBeVisible();
      await expect(caption(page)).toHaveValue("El martes");
      await expect
        .poll(() => savedPhotos(id))
        .toEqual([["La zanja", "El martes"]]);

      await button(page, "Quitar foto").click();
      await expect.poll(() => savedPhotos(id)).toEqual([]);
      await button(page, "Descartar").click();
      await expect(caption(page)).toHaveValue("Lo publicado");
      await expect(picture(page, "La zanja")).toBeVisible();
    });

    test("leaving the page while its photo is on its way gives up on it, and the card stays as it was", async ({
      context,
      page,
    }) => {
      const guest = await logInBrowser(context, "irse-del-texto", "guest");
      const { id: imageId } = await saveImage({ alt: "La zanja" });
      const body = photoBody(imageId, "El martes");
      const { id } = await savePost({
        authorId: guest.id,
        title: "Una nota",
        body,
      });
      await page.goto("/posts");
      await page.getByRole("link", { name: "Una nota" }).click();
      await expect(page).toHaveURL(`/posts/${id}/edit`);
      const uploads = await heldUploads(page);
      await card(page, "Foto").getByRole("button", { name: "Cambiar" }).click();
      await pickFile(page, "Elegir archivo", await jpeg("otra.jpg"));
      await field(page, "Descripción").fill("Otra");
      const cancelled = page.waitForEvent("requestfailed");
      await button(page, "Guardar").click();
      await expect.poll(uploads.count).toBe(1);

      await page.goBack();
      await expect(page).toHaveURL("/posts");
      await cancelled;
      uploads.release();
      await page.goForward();

      await expect(page).toHaveURL(`/posts/${id}/edit`);
      await expect(picture(page, "La zanja")).toBeVisible();
      await expect(photoWindow(page)).toHaveCount(0);
      expect(await savedBlocks(id)).toEqual(body.root.children);
      // The window still answers its card.
      await card(page, "Foto").getByRole("button", { name: "Cambiar" }).click();
      await expect(button(page, "Elegir archivo")).toBeVisible();
    });
  });

  test("while the page starts a card shows its words, one under the other", async ({
    context,
    page,
  }) => {
    const guest = await logInBrowser(context, "tarjeta-al-abrir", "guest");
    const { id } = await savePost({
      authorId: guest.id,
      body: bodyWith(
        quote("El caño es viejo.", "Jefe de obra"),
        question(),
        paragraph("Después"),
      ),
    });
    await page.route("**/_next/static/**/*.js", (route) => route.abort());

    await page.goto(`/posts/${id}/edit`);

    await expect(page.getByText("Jefe de obra")).toHaveText(
      "El caño es viejo.\nJefe de obra",
      { useInnerText: true },
    );
    await expect(page.getByText("Después")).toBeVisible();
  });
});

// In a tab beside, as another Administrador would.
async function deletePassingPosts(
  page: Page,
  from: { id: number; name: string },
  toName: string,
) {
  const other = await page.context().newPage();
  await other.goto(`/categories/${from.id}`);
  await other.getByRole("tab", { name: "Configuración" }).click();
  await button(other, "Eliminar").click();
  const box = other.getByRole("alertdialog", {
    name: `¿Eliminar ${from.name}?`,
  });
  await box.getByRole("combobox", { name: "Pasar las notas a" }).click();
  await other.getByRole("option", { name: toName }).click();
  await button(box, "Pasar y eliminar").click();
  await expect(other).toHaveURL("/categories");
  await other.close();
}

// Holds the first save until it is let go, and counts those answered.
async function holdFirstSave(page: Page) {
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route(
    "**/api/posts/*",
    async (route) => {
      await held;
      await route.continue();
    },
    { times: 1 },
  );
  let answered = 0;
  page.on("response", (response) => {
    if (response.request().method() === "PATCH") answered++;
  });
  return {
    sent: page.waitForRequest("**/api/posts/*"),
    release: () => release(),
    answered: () => answered,
  };
}

async function openFutbolPost(
  context: BrowserContext,
  page: Page,
  name: string,
  others: string[] = [],
) {
  const admin = await logInBrowser(context, name, "admin");
  const futbol = await saveCategory({ name: "Fútbol", slug: "futbol" });
  const deportes = await saveCategory({ name: "Deportes", slug: "deportes" });
  const cultura = await saveCategory({ name: "Cultura", slug: "cultura" });
  const { id } = await savePost({
    authorId: admin.id,
    title: "La final",
    categoryIds: others.includes("Cultura")
      ? [futbol.id, cultura.id]
      : [futbol.id],
  });
  await openPost(page, id);
  const picked = page.getByRole("group", { name: "Categorías" });
  await expect(button(picked, "Quitar Fútbol")).toBeVisible();
  return { id, futbol, deportes, cultura, picked };
}

async function pickCategory(page: Page, name: string) {
  await page.getByRole("combobox", { name: "Agregar categoría" }).click();
  await page.getByRole("option", { name }).click();
  await page.keyboard.press("Escape");
}

test("a post left open takes the category that took a deleted one's place", async ({
  context,
  page,
}) => {
  await page.clock.install();
  const { id, futbol, deportes, cultura, picked } = await openFutbolPost(
    context,
    page,
    "categoria-pasada",
    ["Cultura"],
  );
  await deletePassingPosts(page, futbol, "Deportes");
  let saves = 0;
  page.on("request", (request) => {
    if (request.method() === "PATCH") saves++;
  });

  await field(page, "Título").fill("La final del año");
  await field(page, "Bajada").focus();

  await expect(
    page
      .getByText("Una categoría ya no existe. Revise las categorías.")
      .first(),
  ).toBeVisible();
  await expect(button(picked, "Quitar Deportes")).toBeVisible();
  await expect(picked).toContainText("2 / 20");
  expect(await readPost(id)).toMatchObject({
    title: "La final del año",
    categoryIds: [deportes.id, cultura.id],
  });
  // Longer than the wait before a save: the form holds what was answered, so there is nothing to save.
  await page.clock.runFor(3000);
  expect(saves).toBe(1);
  await button(picked, "Quitar Deportes").click();
  await button(picked, "Quitar Cultura").click();
  await expect.poll(async () => (await readPost(id)).categoryIds).toEqual([]);
});

test("a category picked before the page knows of a deletion never costs the post the one in its place", async ({
  context,
  page,
}) => {
  const { id, futbol, deportes, picked } = await openFutbolPost(
    context,
    page,
    "categoria-no-listada",
  );
  await deletePassingPosts(page, futbol, "Deportes");
  // The save is held, so the pick comes while the form still holds the deleted one.
  const save = await holdFirstSave(page);
  await page.getByRole("combobox", { name: "Agregar categoría" }).click();
  await button(page, "Nueva categoría").click();
  const dialog = page.getByRole("dialog", { name: "Nueva categoría" });
  await dialog.getByRole("textbox", { name: "Nombre" }).fill("Turismo");
  await button(dialog, "Crear").click();
  await save.sent;
  await pickCategory(page, "Cultura");
  save.release();

  // The pick went with the deleted one, so the post keeps what it has.
  await expect(picked).toContainText("1 / 20");
  await expect(button(picked, "Quitar Deportes")).toBeVisible();
  expect((await readPost(id)).categoryIds).toEqual([deportes.id]);
});

test("removing the deleted category before the page knows of it takes the one in its place with it", async ({
  context,
  page,
}) => {
  const { id, futbol, cultura, picked } = await openFutbolPost(
    context,
    page,
    "categoria-quitada",
  );
  await deletePassingPosts(page, futbol, "Deportes");
  const save = await holdFirstSave(page);
  await button(picked, "Quitar Fútbol").click();
  await save.sent;
  await pickCategory(page, "Cultura");
  save.release();

  await expect
    .poll(async () => (await readPost(id)).categoryIds)
    .toEqual([cultura.id]);
  await expect(button(picked, "Quitar Cultura")).toBeVisible();
  await expect(picked).toContainText("1 / 20");
});

test("a slow save never brings back a category the person removed", async ({
  context,
  page,
}) => {
  await page.clock.install();
  const { id, futbol, deportes, picked } = await openFutbolPost(
    context,
    page,
    "categoria-lenta",
  );
  const save = await holdFirstSave(page);
  await pickCategory(page, "Cultura");
  await save.sent;
  await button(picked, "Quitar Cultura").click();
  // Longer than the wait before a save, so the next one is waiting its turn.
  await page.clock.runFor(2500);
  await deletePassingPosts(page, futbol, "Deportes");
  save.release();
  await expect.poll(save.answered).toBeGreaterThanOrEqual(2);
  await field(page, "Título").fill("La final del año");
  await field(page, "Bajada").focus();

  await expect
    .poll(async () => (await readPost(id)).title)
    .toBe("La final del año");
  expect((await readPost(id)).categoryIds).toEqual([deportes.id]);
  await expect(button(picked, "Quitar Deportes")).toBeVisible();
  await expect(picked).toContainText("1 / 20");
});

test("removing the deleted category while its save is on its way leaves out the one in its place", async ({
  context,
  page,
}) => {
  const { id, futbol, picked } = await openFutbolPost(
    context,
    page,
    "categoria-en-camino",
  );
  const save = await holdFirstSave(page);
  await field(page, "Título").fill("La final del año");
  await save.sent;
  await deletePassingPosts(page, futbol, "Deportes");
  await button(picked, "Quitar Fútbol").click();
  await field(page, "Bajada").fill("Se juega el domingo");
  save.release();

  await expect
    .poll(() => saved(id))
    .toMatchObject({
      title: "La final del año",
      summary: "Se juega el domingo",
      categories: [],
    });
  await expect(picked).toContainText("0 / 20");
  await expect(field(page, "Bajada")).toHaveValue("Se juega el domingo");
});

test("a cover that is gone leaves the one the post has now, and the page says so", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "portada-borrada", "guest");
  const first = await saveImage({ alt: "La primera" });
  const second = await saveImage({ alt: "La segunda" });
  const { id } = await savePost({
    authorId: guest.id,
    title: "La final",
    coverImageId: first.id,
  });
  await openPost(page, id);
  await expect(page.getByRole("img", { name: "La primera" })).toBeVisible();

  // As another tab that changes it and then the night clean-up leave it.
  await db.update(posts).set({ coverImageId: second.id });
  await db.delete(images).where(eq(images.id, first.id));
  await field(page, "Título").fill("La final del año");
  await field(page, "Bajada").focus();

  await expect(
    page.getByText("La foto de portada ya no existe. Revísela.").first(),
  ).toBeVisible();
  await expect(page.getByRole("img", { name: "La segunda" })).toBeVisible();
  expect((await savedCover(id)).cover).toMatchObject({ alt: "La segunda" });

  // With none left in the post, none in the form.
  await db.update(posts).set({ coverImageId: null });
  await db.delete(images).where(eq(images.id, second.id));
  await field(page, "Título").fill("La gran final");
  await field(page, "Bajada").focus();

  await expect(button(page, "Agregar foto de portada")).toBeVisible();
  await expect.poll(async () => (await saved(id))?.title).toBe("La gran final");
  expect((await savedCover(id)).cover).toBeNull();
});

test("a cover that is gone, taken out while its save is on its way, gets no notice", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "portada-quitada", "guest");
  const cover = await saveImage({ alt: "La plaza" });
  const { id } = await savePost({
    authorId: guest.id,
    title: "La final",
    coverImageId: cover.id,
  });
  await openPost(page, id);
  // As another tab that takes it out and then the night clean-up leave it.
  await db.update(posts).set({ coverImageId: null });
  await db.delete(images).where(eq(images.id, cover.id));
  const saves = await holdSaves(page);
  await field(page, "Título").fill("La gran final");
  await field(page, "Bajada").focus();
  await expect.poll(saves.sent).toBe(1);

  await button(page, "Quitar").click();
  const lastAnswer = page.waitForResponse(
    (response) =>
      response.request().method() === "PATCH" && response.status() === 204,
  );
  saves.answer();
  await lastAnswer;

  await expect(button(page, "Agregar foto de portada")).toBeVisible();
  await expect(page.getByText(/ya no existe/)).toHaveCount(0);
});

test("a long title never makes a post's pages wider than a phone's, a tablet's or a small laptop's screen", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "titulo-largo", "admin");
  const title =
    "El municipio anuncia las obras de desagüe para los barrios del sur de la capital";
  const { id } = await saveComplete(admin.id, { state: "published" });
  await db.update(posts).set({ title }).where(eq(posts.id, id));

  for (const width of [390, 768, 820, 1024]) {
    await page.setViewportSize({ width, height: 900 });

    for (const path of [`/posts/${id}/edit`, `/posts/${id}`]) {
      await page.goto(path);
      await expect(trail(page)).toContainText(title.slice(0, 10));
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        ),
        `${path} at ${width} px`,
      ).toBeLessThanOrEqual(0);
      // Of the trail and the summary's facts, only the title is cut short.
      const cut = await page
        .getByRole("definition")
        .or(trail(page).getByRole("link"))
        .evaluateAll((all) =>
          all
            .filter((element) => element.scrollWidth > element.clientWidth)
            .map((element) => element.textContent),
        );
      expect(cut.filter((text) => text !== title)).toEqual([]);
    }
  }
});
