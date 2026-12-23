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

function day(date: string) {
  return new Date(`${date}T15:00:00Z`);
}

function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}

function checkbox(page: Page, name: string) {
  return page.getByRole("checkbox", { name, exact: true });
}

function rows(page: Page) {
  return page.getByRole("table").getByRole("row");
}

function bar(page: Page) {
  return page.getByRole("group", { name: "Notas seleccionadas" });
}

// The page's boxes only stay open once it is interactive, and so do its marks.
async function openTrash(page: Page) {
  await page.goto("/posts/trash");
  const all = checkbox(page, "Seleccionar todas");
  await expect(async () => {
    await all.click();
    await expect(all).toBeChecked({ timeout: 250 });
  }).toPass();
  await all.click();
  await expect(all).not.toBeChecked();
}

async function sendToTrash(page: Page) {
  await button(page, "Más acciones").click();
  await page.getByRole("menuitem", { name: "Eliminar" }).click();
  await expect(page).toHaveURL("/posts", { timeout: 15_000 });
  await expect(page.getByText("Nota enviada a la Papelera")).toBeVisible();
}

function trashedTitles() {
  return db.query.posts
    .findMany({
      columns: { title: true },
      where: { trashedAt: { isNotNull: true } },
      orderBy: { id: "asc" },
    })
    .then((found) => found.map(({ title }) => title));
}

test("Eliminar sends a published post to the Papelera, and Deshacer brings it back published", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "eliminar", "admin");
  const { id } = await savePost({
    authorId: admin.id,
    title: "En el sitio",
    state: "published",
  });
  await savePost({ authorId: admin.id, title: "Otra nota" });
  await page.goto(`/posts/${id}/edit`);
  // The page left behind is a 404 now, and must never be seen on the way to the list.
  const seen: string[] = [];
  await page.exposeFunction("saw", (text: string) => seen.push(text));
  await page.evaluate(() => {
    const { saw } = window as unknown as { saw: (text: string) => void };
    new MutationObserver(() => {
      if (/no existe|no encontr/i.test(document.body.innerText)) {
        saw(document.body.innerText);
      }
    }).observe(document.body, { childList: true, subtree: true });
  });

  await sendToTrash(page);

  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).nth(1)).toContainText("Otra nota");
  expect(seen).toEqual([]);
  expect(await trashedTitles()).toEqual(["En el sitio"]);

  await button(page, "Deshacer").click();

  await expect(page.getByText("Nota recuperada")).toBeVisible();
  await expect(page.getByText("Nota enviada a la Papelera")).toHaveCount(0);
  await expect(rows(page)).toHaveCount(3);
  await expect(rows(page).filter({ hasText: "En el sitio" })).toContainText(
    "Publicada",
  );
  expect(await trashedTitles()).toEqual([]);
});

test("Deshacer works from another page of the admin", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "deshacer-lejos", "admin");
  const { id } = await savePost({ authorId: admin.id, title: "Vuelve" });
  await page.goto(`/posts/${id}/edit`);

  await sendToTrash(page);
  await page
    .getByRole("navigation", { name: "Menú" })
    .getByRole("link", { name: "Categorías" })
    .click();
  await expect(page).toHaveURL("/categories");
  await expect(page.getByRole("heading", { name: "Categorías" })).toBeVisible();
  await button(page, "Deshacer").click();

  await expect(page.getByText("Nota recuperada")).toBeVisible();
  expect(await trashedTitles()).toEqual([]);
});

test("Deshacer on a post that left the Papelera meanwhile says so", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "deshacer-tarde", "admin");
  const { id } = await savePost({ authorId: admin.id });
  await page.goto(`/posts/${id}/edit`);

  await sendToTrash(page);
  await db.delete(posts);
  await button(page, "Deshacer").click();

  await expect(
    page.getByText("Lo seleccionado ya no está en la Papelera.").first(),
  ).toBeVisible();
});

test("a post in the Papelera can't be opened", async ({ context, page }) => {
  const admin = await logInBrowser(context, "papelera-404", "admin");
  const { id } = await savePost({
    authorId: admin.id,
    title: "Eliminada",
    trashedAt: new Date(),
  });

  await page.goto(`/posts/${id}/edit`);

  await expect(
    page.getByRole("heading", { name: "Página no encontrada" }),
  ).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await expect(page.getByText("Eliminada")).toHaveCount(0);
});

test("the list's Papelera button leads to everyone's deleted posts, the last one first", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "Lucía Paz", "admin");
  const guest = await saveTestStaff("Martín Ibarra", "guest");
  const cultura = await saveCategory({ name: "Cultura", slug: "cultura" });
  await savePost({
    authorId: admin.id,
    title: "Agenda del fin de semana",
    coverImageId: (await saveImage()).id,
    categoryIds: [cultura.id],
    state: "published",
    trashedAt: day("2025-03-02"),
  });
  await savePost({ authorId: guest.id, trashedAt: day("2025-03-04") });
  await savePost({ authorId: admin.id, title: "Sigue en la lista" });
  await page.goto("/posts");

  await page.getByRole("link", { name: "Papelera", exact: true }).click();

  await expect(page).toHaveURL("/posts/trash");
  await expect(page.getByRole("heading", { name: "Papelera" })).toBeVisible();
  await expect(rows(page)).toHaveText([
    "FotoTítuloAutorEliminada",
    "Sin títuloSin categoríasMartín Ibarra4 mar 2025",
    "Agenda del fin de semanaCulturaLucía Paz2 mar 2025",
  ]);
  await expect(rows(page).nth(2).getByRole("presentation")).toBeVisible();
  await expect(page.getByText("2 notas", { exact: true })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Ruta" })).toHaveText(
    "NotasPapelera",
  );
  await expect(
    page
      .getByRole("navigation", { name: "Menú" })
      .getByRole("link", { name: "Notas" }),
  ).toHaveAttribute("data-active", /.*/);
});

test("a whole row marks its post, and the head's checkbox marks and unmarks all", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "marcar", "admin");
  await savePost({ authorId: admin.id, title: "Una", trashedAt: new Date() });
  await savePost({ authorId: admin.id, title: "Dos", trashedAt: new Date() });
  await openTrash(page);
  const all = checkbox(page, "Seleccionar todas");

  await expect(bar(page)).toContainText(
    "Seleccione notas para restaurarlas o eliminarlas para siempre",
  );
  await expect(button(page, "Restaurar")).toBeDisabled();
  await expect(button(page, "Eliminar para siempre")).toBeDisabled();

  await rows(page).filter({ hasText: "Una" }).click();
  await expect(checkbox(page, "Seleccionar Una")).toBeChecked();
  await expect(bar(page)).toContainText("1 seleccionada");
  await expect(all).toBeChecked({ indeterminate: true });
  await expect(button(page, "Restaurar")).toBeEnabled();
  await expect(button(page, "Eliminar para siempre")).toBeEnabled();

  await all.click();
  await expect(bar(page)).toContainText("2 seleccionadas");
  await expect(all).toBeChecked();
  await all.click();
  await expect(bar(page)).toContainText("Seleccione notas");
  await expect(button(page, "Restaurar")).toBeDisabled();
});

test("Restaurar brings the marked posts back as drafts, without asking", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "restaurar", "admin");
  const { id } = await savePost({
    authorId: admin.id,
    title: "Estuvo en el sitio",
    state: "published",
    slug: "estuvo-en-el-sitio",
    trashedAt: new Date(),
  });
  await savePost({ authorId: admin.id, title: "Queda", trashedAt: new Date() });
  await openTrash(page);

  await checkbox(page, "Seleccionar Estuvo en el sitio").click();
  await button(page, "Restaurar").click();

  await expect(page.getByText("Nota restaurada como borrador")).toBeVisible();
  await expect(rows(page)).toHaveCount(2);
  await expect(bar(page)).toContainText("Seleccione notas");
  expect(await readPost(id)).toMatchObject({
    trashedAt: null,
    publishedVersionId: null,
    slug: "estuvo-en-el-sitio",
  });
  await page
    .getByRole("navigation", { name: "Ruta" })
    .getByRole("link", { name: "Notas" })
    .click();
  await expect(page).toHaveURL("/posts");
  await expect(rows(page).nth(1)).toContainText("Estuvo en el sitio");
  await expect(rows(page).nth(1)).toContainText("Borrador");
});

test("restoring the last post says so and leaves the Papelera empty", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "restaurar-ultima", "admin");
  await savePost({ authorId: admin.id, title: "Única", trashedAt: new Date() });
  await openTrash(page);

  await checkbox(page, "Seleccionar Única").click();
  await button(page, "Restaurar").click();

  await expect(page.getByText("Nota restaurada como borrador")).toBeVisible();
  // The button that had the focus is gone.
  await expect(page.getByText("La papelera está vacía.")).toBeFocused();
  await expect(bar(page)).toHaveCount(0);
  await expect(button(page, "Vaciar la papelera")).toBeDisabled();
});

test("Eliminar para siempre asks first, and deletes only the marked posts", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "para-siempre", "admin");
  for (const title of ["Una", "Dos", "Tres"]) {
    await savePost({
      authorId: admin.id,
      title,
      state: "published",
      trashedAt: new Date(),
    });
  }
  await openTrash(page);
  const remove = button(page, "Eliminar para siempre");
  const box = page.getByRole("alertdialog");

  await checkbox(page, "Seleccionar Una").click();
  await remove.click();
  await expect(box).toHaveAccessibleName("¿Eliminar 1 nota para siempre?");
  await box.getByRole("button", { name: "Cancelar" }).click();
  await expect(box).toHaveCount(0);
  await expect(bar(page)).toContainText("1 seleccionada");

  await checkbox(page, "Seleccionar Tres").click();
  await remove.click();
  await expect(box).toHaveAccessibleName("¿Eliminar 2 notas para siempre?");
  await expect(box).toHaveAccessibleDescription("No se puede deshacer.");
  expect(await trashedTitles()).toEqual(["Una", "Dos", "Tres"]);
  await box.getByRole("button", { name: "Eliminar para siempre" }).click();

  await expect(page.getByText("2 notas eliminadas para siempre")).toBeVisible();
  await expect(box).toHaveCount(0);
  await expect(rows(page)).toHaveCount(2);
  await expect(bar(page)).toContainText("Seleccione notas");
  expect(await db.query.posts.findMany({ columns: { title: true } })).toEqual([
    { title: "Dos" },
  ]);
});

test("Vaciar la papelera asks first, and deletes every post it counted", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "vaciar", "admin");
  const other = await saveTestStaff("otra-persona", "guest");
  await savePost({ authorId: admin.id, trashedAt: new Date() });
  await savePost({ authorId: other.id, trashedAt: new Date() });
  await savePost({ authorId: admin.id, title: "En la lista" });
  await openTrash(page);
  const box = page.getByRole("alertdialog", { name: "¿Vaciar la papelera?" });

  await button(page, "Vaciar la papelera").click();
  await expect(box).toHaveAccessibleDescription(
    "Se eliminan para siempre las 2 notas de la papelera. No se puede deshacer.",
  );
  // Sent there after the box counted them, so nobody has seen it.
  await savePost({
    authorId: other.id,
    title: "Recién llegada",
    trashedAt: new Date(),
  });
  await box.getByRole("button", { name: "Vaciar la papelera" }).click();

  await expect(page.getByText("2 notas eliminadas para siempre")).toBeVisible();
  await expect(box).toHaveCount(0);
  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).nth(1)).toContainText("Recién llegada");

  await button(page, "Vaciar la papelera").click();
  await expect(box).toHaveAccessibleDescription(
    "Se elimina para siempre la nota de la papelera. No se puede deshacer.",
  );
  await box.getByRole("button", { name: "Vaciar la papelera" }).click();
  await expect(page.getByText("1 nota eliminada para siempre")).toBeVisible();
  await expect(page.getByText("La papelera está vacía.")).toBeVisible();
  expect(await db.query.posts.findMany({ columns: { title: true } })).toEqual([
    { title: "En la lista" },
  ]);
});

test("acting on posts that left the Papelera from another tab says so and shows what is there", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "segunda-copia", "admin");
  const { id } = await savePost({
    authorId: admin.id,
    title: "Ya restaurada",
    trashedAt: new Date(),
  });
  await openTrash(page);
  await checkbox(page, "Seleccionar Ya restaurada").click();
  await db.update(posts).set({ trashedAt: null });

  await button(page, "Eliminar para siempre").click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Eliminar para siempre" })
    .click();

  await expect(
    page.getByText("Lo seleccionado ya no está en la Papelera.").first(),
  ).toBeVisible();
  await expect(page.getByText("La papelera está vacía.")).toBeVisible();
  expect((await readPost(id)).title).toBe("Ya restaurada");
});

test("an Invitado sees, restores and deletes only their own posts, without Autor", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "papelera-propia", "guest");
  const other = await saveTestStaff("otra", "guest");
  await savePost({
    authorId: guest.id,
    title: "Mía",
    trashedAt: day("2025-03-02"),
  });
  await savePost({
    authorId: other.id,
    title: "De otra",
    trashedAt: day("2025-03-02"),
  });
  await openTrash(page);

  await expect(rows(page)).toHaveText([
    "FotoTítuloEliminada",
    "MíaSin categorías2 mar 2025",
  ]);
  await expect(page.getByText("1 nota", { exact: true })).toBeVisible();
  await button(page, "Vaciar la papelera").click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Vaciar la papelera" })
    .click();

  await expect(page.getByText("La papelera está vacía.")).toBeVisible();
  expect(await trashedTitles()).toEqual(["De otra"]);
});

test("an Invitado sends their draft to the Papelera, but not their published post", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "eliminar-propia", "guest");
  const draft = await savePost({ authorId: guest.id, title: "Mi borrador" });
  const published = await savePost({
    authorId: guest.id,
    title: "Mi publicada",
    state: "published",
  });

  await page.goto(`/posts/${published.id}/edit`);
  await expect(page.getByText("Publicada", { exact: true })).toBeVisible();
  await button(page, "Más acciones").click();
  await expect(page.getByRole("menuitem")).toHaveText(["Ver en el sitio"]);

  await page.goto(`/posts/${draft.id}/edit`);
  await button(page, "Más acciones").click();
  await expect(page.getByRole("menuitem")).toHaveText(["Eliminar"]);
  await page.getByRole("menuitem", { name: "Eliminar" }).click();

  await expect(page).toHaveURL("/posts");
  await expect(page.getByText("Nota enviada a la Papelera")).toBeVisible();
  expect(await trashedTitles()).toEqual(["Mi borrador"]);
});

test("deleting the last posts keeps the focus in the box, then on the empty Papelera", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "foco", "admin");
  await savePost({ authorId: admin.id, title: "Única", trashedAt: new Date() });
  await openTrash(page);
  const confirm = page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Eliminar para siempre" });
  await page.route("**/posts/trash", async (route) => {
    if (route.request().method() === "POST") {
      await new Promise((done) => setTimeout(done, 1000));
    }
    await route.continue();
  });

  await checkbox(page, "Seleccionar Única").click();
  await button(page, "Eliminar para siempre").click();
  await confirm.click();
  await expect(confirm).toBeDisabled();
  await expect(confirm).toBeFocused();

  await expect(page.getByText("La papelera está vacía.")).toBeFocused();
});

test("a Restaurar on its way keeps what is marked after it, and a failed one keeps every mark", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "marcas", "admin");
  for (const title of ["Una", "Dos"]) {
    await savePost({ authorId: admin.id, title, trashedAt: new Date() });
  }
  await openTrash(page);
  let answer: (how: "fail" | "pass") => void = () => {};
  await page.route("**/posts/trash", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const how = await new Promise<"fail" | "pass">((resolve) => {
      answer = resolve;
    });
    return how === "fail" ? route.abort() : route.continue();
  });

  await checkbox(page, "Seleccionar Una").click();
  const failed = page.waitForRequest((request) => request.method() === "POST");
  await button(page, "Restaurar").click();
  await failed;
  answer("fail");
  await expect(
    page.getByText("No se pudo completar el pedido.").first(),
  ).toBeVisible();
  await expect(checkbox(page, "Seleccionar Una")).toBeChecked();

  const sent = page.waitForRequest((request) => request.method() === "POST");
  await button(page, "Restaurar").click();
  await sent;
  await checkbox(page, "Seleccionar Dos").click();
  answer("pass");

  await expect(page.getByText("Nota restaurada como borrador")).toBeVisible();
  await expect(rows(page)).toHaveCount(2);
  await expect(checkbox(page, "Seleccionar Dos")).toBeChecked();
  await expect(bar(page)).toContainText("1 seleccionada");
});

test("marks are gone after leaving the Papelera and coming back", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "marcas-al-salir", "admin");
  await savePost({ authorId: admin.id, title: "Una", trashedAt: new Date() });
  await openTrash(page);
  await checkbox(page, "Seleccionar Una").click();
  await expect(bar(page)).toContainText("1 seleccionada");

  await page
    .getByRole("navigation", { name: "Ruta" })
    .getByRole("link", { name: "Notas" })
    .click();
  await expect(page).toHaveURL("/posts");
  await page.goBack();
  await expect(page).toHaveURL("/posts/trash");

  await expect(checkbox(page, "Seleccionar Una")).not.toBeChecked();
  await expect(bar(page)).toContainText("Seleccione notas");
});

test("a question left with the browser's Back is closed on return", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "volver", "admin");
  await savePost({ authorId: admin.id, trashedAt: new Date() });
  await page.goto("/posts");
  await page.getByRole("link", { name: "Papelera", exact: true }).click();
  await expect(page).toHaveURL("/posts/trash");
  await button(page, "Vaciar la papelera").click();
  await expect(page.getByRole("alertdialog")).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL("/posts");
  await page.goForward();

  await expect(page).toHaveURL("/posts/trash");
  await expect(
    page.getByRole("heading", { name: "Papelera", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(button(page, "Vaciar la papelera")).toBeEnabled();
});

test("on a phone the rows are cards that mark their post", async ({
  context,
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const admin = await logInBrowser(context, "Lucía Paz", "admin");
  await savePost({
    authorId: admin.id,
    title: "Agenda del fin de semana",
    trashedAt: day("2025-03-02"),
  });
  await page.goto("/posts/trash");
  const card = page
    .getByRole("listitem")
    .filter({ hasText: "Agenda del fin de semana" });

  await expect(card).toContainText("Lucía · Eliminada 2 mar 2025");
  await expect(async () => {
    await card.click({ position: { x: 200, y: 40 } });
    await expect(
      checkbox(page, "Seleccionar Agenda del fin de semana"),
    ).toBeChecked({ timeout: 250 });
  }).toPass();
  await expect(bar(page)).toContainText("1 seleccionada");
  await expect(button(page, "Restaurar")).toBeEnabled();
});
