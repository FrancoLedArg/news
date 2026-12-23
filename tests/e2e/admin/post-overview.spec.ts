import { expect, test, type Page } from "@playwright/test";

import { db } from "@/lib/db";
import { categories, posts } from "@/lib/db/schema";

import { saveCategory } from "../../helpers/categories";
import { saveImage } from "../../helpers/images";
import { logInBrowser, saveTestStaff } from "../../helpers/logInBrowser";
import { readPost, savePost } from "../../helpers/posts";

test.beforeEach(async () => {
  await db.delete(posts);
  await db.delete(categories);
});

// Saves a published post with nothing missing.
async function savePublished(
  authorId: string,
  options: Partial<Parameters<typeof savePost>[0]> = {},
) {
  const cultura = await saveCategory({ name: "Cultura", slug: "cultura" });
  return savePost({
    authorId,
    title: "Llueve en Loreto",
    summary: "Cayeron 80 milímetros.",
    coverImageId: (await saveImage()).id,
    categoryIds: [cultura.id],
    state: "published",
    slug: "llueve-en-loreto",
    ...options,
  });
}

function trail(page: Page) {
  return page.getByRole("navigation", { name: "Ruta" });
}

function menuButton(page: Page) {
  return page.getByRole("button", { name: "Más acciones" });
}

async function pick(page: Page, name: string) {
  await menuButton(page).click();
  await page.getByRole("menuitem", { name }).click();
}

// Holds the page's actions back until `answer` is called.
async function holdActions(page: Page, id: number) {
  let answer = () => {};
  const isHeld = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route(`**/posts/${id}`, async (route) => {
    if (route.request().method() === "POST") await isHeld;
    await route.continue();
  });
  const sent = page.waitForRequest((request) => request.method() === "POST");
  return { sent, answer };
}

test("a published post opens on its summary, with its facts and the place of its statistics", async ({
  context,
  page,
}) => {
  await logInBrowser(context, "resumen", "admin");
  const author = await saveTestStaff("autora-resumen", "guest");
  const { id } = await savePublished(author.id, {
    state: "changes",
    firstPublishedAt: new Date("2025-03-01T12:40:00Z"),
    updatedAt: new Date("2025-03-02T12:00:00Z"),
  });
  await page.goto("/posts");

  await page.getByRole("link", { name: "Llueve en Loreto" }).click();

  await expect(page).toHaveURL(`/posts/${id}`);
  await expect(
    page.getByRole("heading", { name: "Llueve en Loreto", level: 1 }),
  ).toBeVisible();
  await expect(trail(page)).toHaveText("NotasLlueve en Loreto");
  await expect(page.getByRole("term")).toHaveText([
    "Estado",
    "Categorías",
    "Autor",
    "Publicada",
    "Último cambio",
    "Visitas",
    "Compartida",
  ]);
  await expect(page.getByRole("definition")).toHaveText([
    "Con cambios",
    "Cultura",
    "autora-resumen",
    "1 mar 2025, 09:40",
    "2 mar 2025",
    "—Sin datos",
    "—Sin datos",
  ]);
  await expect(
    page.getByRole("heading", { name: "Rendimiento" }),
  ).toBeVisible();
  const span = page.getByRole("group", { name: "Período" });
  await expect(span.getByRole("button", { name: "Semana" })).toBeDisabled();
  await expect(span.getByRole("button", { name: "Mes" })).toBeDisabled();
  await expect(
    page.getByText("Aquí se verán las estadísticas de la nota"),
  ).toBeVisible();
});

test("a draft's address leads to its writing page", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "resumen-borrador", "guest");
  const { id } = await savePost({ authorId: guest.id, title: "Un borrador" });

  await page.goto(`/posts/${id}`);

  await expect(page).toHaveURL(`/posts/${id}/edit`);
  await expect(page.getByRole("textbox", { name: "Título" })).toHaveValue(
    "Un borrador",
  );
});

test("Editar nota opens the writing page, and its trail leads back to the summary with what was changed", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "editar-nota", "guest");
  const { id } = await savePublished(guest.id);
  await page.goto(`/posts/${id}`);

  await page.getByRole("link", { name: "Editar nota" }).click();

  await expect(page).toHaveURL(`/posts/${id}/edit`);
  await expect(trail(page)).toHaveText("NotasLlueve en LoretoEditar");
  const title = page.getByRole("textbox", { name: "Título" });
  await expect(title).toHaveValue("Llueve en Loreto");
  const landed = page.waitForResponse("**/api/posts/*");
  await title.fill("Llueve en Añatuya");
  await landed;
  await expect(trail(page)).toHaveText("NotasLlueve en AñatuyaEditar");

  await trail(page).getByRole("link", { name: "Llueve en Añatuya" }).click();
  await expect(page).toHaveURL(`/posts/${id}`);
  await expect(
    page.getByRole("heading", { name: "Llueve en Añatuya" }),
  ).toBeVisible();
  await expect(page.getByRole("definition").first()).toHaveText("Con cambios");
});

test("Back from the writing page shows the summary with the words typed right before", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "volver-al-resumen", "guest");
  const { id } = await savePublished(guest.id);
  await page.goto(`/posts/${id}`);
  await page.getByRole("link", { name: "Editar nota" }).click();
  await expect(page).toHaveURL(`/posts/${id}/edit`);
  const title = page.getByRole("textbox", { name: "Título" });
  await expect(title).toHaveValue("Llueve en Loreto");

  await title.fill("Llueve en Añatuya");
  await page.goBack();

  await expect(page).toHaveURL(`/posts/${id}`);
  await expect(
    page.getByRole("heading", { name: "Llueve en Añatuya" }),
  ).toBeVisible();
});

test("the ··· menu opens the post on the site in a new tab, and closes", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "ver-en-el-sitio", "admin");
  const { id } = await savePublished(admin.id);
  await page.goto(`/posts/${id}`);

  await menuButton(page).click();
  await expect(page.getByRole("menuitem")).toHaveText([
    "Ver en el sitio",
    "Despublicar",
    "Eliminar",
  ]);
  const opened = context.waitForEvent("page");
  await page.getByRole("menuitem", { name: "Ver en el sitio" }).click();

  const site = new URL((await opened).url());
  expect(site.hostname).toBe("localhost");
  expect(site.pathname).toBe("/post/llueve-en-loreto");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(page).toHaveURL(`/posts/${id}`);
});

test("an Invitado may only see their published post on the site, and edit it", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "resumen-invitado", "guest");
  const { id } = await savePublished(guest.id);
  await page.goto(`/posts/${id}`);

  await menuButton(page).click();

  await expect(page.getByRole("menuitem")).toHaveText(["Ver en el sitio"]);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("link", { name: "Editar nota" })).toBeVisible();
});

test("Despublicar leads to the writing page of the draft it leaves, and Back to the list", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "resumen-despublicar", "admin");
  const { id } = await savePublished(admin.id);
  await page.goto("/posts");
  await page.getByRole("link", { name: "Llueve en Loreto" }).click();
  await expect(page).toHaveURL(`/posts/${id}`);

  await pick(page, "Despublicar");

  await expect(page.getByText("Nota despublicada")).toBeVisible();
  await expect(page).toHaveURL(`/posts/${id}/edit`);
  await expect(page.getByText("Borrador", { exact: true })).toBeVisible();
  await expect(trail(page)).toHaveText("NotasLlueve en Loreto");
  expect((await readPost(id)).publishedVersionId).toBeNull();

  await page.goBack();
  await expect(page).toHaveURL("/posts");
  await expect(page.getByRole("row").nth(1)).toContainText("Borrador");
});

test("a post unpublished here and published again opens on its summary, and stays there", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "resumen-otra-vez", "admin");
  const { id } = await savePublished(admin.id);
  await page.goto(`/posts/${id}`);
  await pick(page, "Despublicar");
  await expect(page).toHaveURL(`/posts/${id}/edit`);
  await page.getByRole("button", { name: "Publicar", exact: true }).click();
  await expect(page.getByText("Nota publicada")).toBeVisible();

  await trail(page).getByRole("link", { name: "Llueve en Loreto" }).click();

  await expect(page).toHaveURL(`/posts/${id}`);
  // A redirect kept from the time it was a draft would leave a moment later.
  await page.waitForTimeout(1500);
  await expect(page).toHaveURL(`/posts/${id}`);
  await expect(
    page.getByRole("heading", { name: "Rendimiento" }),
  ).toBeVisible();
});

test("a Despublicar that answers after its limit still says so, and leads to the writing page", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "resumen-lento", "admin");
  const { id } = await savePublished(admin.id);
  await page.clock.install();
  await page.goto(`/posts/${id}`);
  const { sent, answer } = await holdActions(page, id);

  await pick(page, "Despublicar");
  await sent;
  await page.clock.fastForward(30_000);
  await expect(
    page.getByText("No se pudo completar el pedido.").first(),
  ).toBeVisible();
  answer();

  await expect(page.getByText("Nota despublicada")).toBeVisible();
  await expect(page).toHaveURL(`/posts/${id}/edit`);
});

test("Eliminar leads to the list, and Deshacer brings the post back published", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "resumen-eliminar", "admin");
  const { id } = await savePublished(admin.id);
  await page.goto(`/posts/${id}`);

  await pick(page, "Eliminar");

  await expect(page).toHaveURL("/posts");
  await expect(page.getByText("Nota enviada a la Papelera")).toBeVisible();
  await expect(page.getByText("Todavía no hay notas.")).toBeVisible();

  await page.getByRole("button", { name: "Deshacer" }).click();
  await expect(page.getByText("Nota recuperada")).toBeVisible();
  await page.getByRole("link", { name: "Llueve en Loreto" }).click();
  await expect(page).toHaveURL(`/posts/${id}`);
  await expect(page.getByRole("definition").first()).toHaveText("Publicada");
});

test("leaving once Eliminar was sent stays on the page chosen, with Deshacer", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "resumen-salir", "admin");
  const { id } = await savePublished(admin.id);
  await page.goto(`/posts/${id}`);
  const { sent, answer } = await holdActions(page, id);

  await pick(page, "Eliminar");
  await sent;
  await expect(menuButton(page)).toBeDisabled();
  await page
    .getByRole("navigation", { name: "Menú" })
    .getByRole("link", { name: "Categorías" })
    .click();
  // The first visit to a page waits for the dev server to compile it.
  await expect(page).toHaveURL("/categories", { timeout: 15_000 });
  answer();

  await expect(page.getByText("Nota enviada a la Papelera")).toBeVisible();
  await expect(page.getByRole("button", { name: "Deshacer" })).toBeVisible();
  await expect(page).toHaveURL("/categories");
  expect((await readPost(id)).trashedAt).not.toBeNull();
});

test("a Despublicar with no answer says so, and leaves the menu ready", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "resumen-colgado", "admin");
  const { id } = await savePublished(admin.id);
  await page.clock.install();
  await page.goto(`/posts/${id}`);
  const { sent } = await holdActions(page, id);

  await pick(page, "Despublicar");
  await sent;
  await page.clock.fastForward(30_000);

  await expect(
    page
      .getByText("No se pudo completar el pedido. Inténtelo de nuevo.")
      .first(),
  ).toBeVisible();
  await expect(menuButton(page)).toBeEnabled();
  await expect(page).toHaveURL(`/posts/${id}`);
});

test("an Invitado gets the 404 on another writer's post, as on an unknown one and one in the Papelera", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "resumen-ajeno", "guest");
  const other = await saveTestStaff("otra-del-resumen", "guest");
  const { id } = await savePublished(other.id, { title: "De otra" });
  const own = await savePost({
    authorId: guest.id,
    title: "Propia",
    state: "published",
  });
  const trashed = await savePost({
    authorId: guest.id,
    title: "En la Papelera",
    state: "published",
    trashedAt: new Date(),
  });

  for (const address of [
    id,
    trashed.id,
    id + 1000,
    "abc",
    `${own.id}.0`,
    `0x${own.id.toString(16)}`,
  ]) {
    await page.goto(`/posts/${address}`);
    await expect(
      page.getByRole("heading", { name: "Página no encontrada" }),
    ).toBeVisible();
    await expect(page.getByText(/De otra|En la Papelera|Propia/)).toHaveCount(
      0,
    );
  }
});
