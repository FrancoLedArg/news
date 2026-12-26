import { expect, test, type Page } from "@playwright/test";

import { db } from "@/lib/db";
import { categories, posts } from "@/lib/db/schema";

import { saveCategory } from "../../helpers/categories";
import { saveImage } from "../../helpers/images";
import { logInBrowser, saveTestStaff } from "../../helpers/logInBrowser";
import { savePost } from "../../helpers/posts";

test.beforeEach(async () => {
  await db.delete(posts);
  await db.delete(categories);
});

function titles(page: Page) {
  return page.getByRole("table").getByRole("link");
}

function day(date: string) {
  return new Date(`${date}T15:00:00Z`);
}

test("an Administrador sees every post outside the Papelera, newest first, with its categories, author and state", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "lista-notas", "admin");
  const guest = await saveTestStaff("invitada-lista", "guest");
  const cultura = await saveCategory({ name: "Cultura", slug: "cultura" });
  const cine = await saveCategory({ name: "Cine", slug: "cine" });
  await savePost({
    authorId: guest.id,
    title: "La Feria del Libro abre",
    coverImageId: (await saveImage()).id,
    categoryIds: [cultura.id, cine.id],
    state: "published",
    createdAt: day("2025-03-02"),
    updatedAt: day("2025-03-02"),
  });
  await savePost({
    authorId: admin.id,
    title: "Corte de agua en La Banda",
    state: "changes",
    createdAt: day("2025-03-04"),
    updatedAt: day("2025-03-04"),
  });
  await savePost({
    authorId: guest.id,
    categoryIds: [cultura.id],
    createdAt: day("2025-03-03"),
    updatedAt: day("2025-03-03"),
  });
  await savePost({
    authorId: admin.id,
    title: "Nota en la Papelera",
    trashedAt: day("2025-03-05"),
  });

  await page.goto("/posts");

  await expect(page.getByRole("heading", { name: "Notas" })).toBeVisible();
  await expect(page.getByRole("row")).toHaveText([
    "FotoTítuloAutorEstadoÚltimo cambio",
    "Corte de agua en La BandaSin categoríaslista-notasCon cambios4 mar 2025",
    "Sin títuloCulturainvitada-listaBorrador3 mar 2025",
    "La Feria del Libro abreCine, Culturainvitada-listaPublicada2 mar 2025",
  ]);
  // Only that post has a photo; its title beside it names it already.
  const photos = page.getByRole("table").getByRole("presentation");
  await expect(photos).toHaveCount(1);
  await expect(
    page.getByRole("row").nth(3).getByRole("presentation"),
  ).toBeVisible();
  await expect(page.getByText("3 notas")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Ruta" })).toHaveText(
    "Notas",
  );
});

test("a post changed today shows its hour", async ({ context, page }) => {
  const admin = await logInBrowser(context, "hoy", "admin");
  await savePost({ authorId: admin.id, title: "Recién escrita" });

  await page.goto("/posts");

  await expect(page.getByRole("row").nth(1)).toContainText(
    /Borrador\s*Hoy, \d\d:\d\d$/,
  );
  await expect(page.getByText("1 nota", { exact: true })).toBeVisible();
});

test("an Invitado sees only their own posts, without Autor", async ({
  context,
  page,
}) => {
  const guest = await logInBrowser(context, "solo-mias", "guest");
  const other = await saveTestStaff("otra", "guest");
  await savePost({
    authorId: guest.id,
    title: "Mi borrador",
    updatedAt: day("2025-03-02"),
  });
  await savePost({ authorId: other.id, title: "Nota de otra" });

  await page.goto("/posts");

  await expect(page.getByRole("row")).toHaveText([
    "FotoTítuloEstadoÚltimo cambio",
    "Mi borradorSin categoríasBorrador2 mar 2025",
  ]);

  await page.getByRole("button", { name: "Filtros" }).click();
  await expect(page.getByRole("group", { name: "Estado" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Autor" })).toHaveCount(0);

  await page.goto(`/posts?author=${other.id}`);
  await expect(titles(page)).toHaveText(["Mi borrador"]);
});

test("Notas is in the menu for every staff member, and marked on the list", async ({
  context,
  page,
}) => {
  await logInBrowser(context, "menu-notas", "guest");
  await page.goto("/");
  const menu = page.getByRole("navigation", { name: "Menú" });
  const notas = menu.getByRole("link", { name: "Notas" });

  await expect(menu.getByRole("link")).toHaveText([
    "Inicio",
    "Notas",
    "Ver el sitio",
  ]);
  await expect(notas).not.toHaveAttribute("data-active");

  await notas.click();

  await expect(page).toHaveURL("/posts");
  await expect(page.getByText("Todavía no hay notas.")).toBeVisible();
  await expect(notas).toHaveAttribute("data-active");
  await expect(page.getByRole("table")).toHaveCount(0);
});

test("search finds titles without minding accents, capitals or symbols, and stays in the address", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "buscar-notas", "admin");
  for (const title of [
    "Política de precios",
    "Policiales: un robo",
    "Lluvia",
  ]) {
    await savePost({ authorId: admin.id, title });
  }
  await page.goto("/posts");
  const search = page.getByRole("searchbox", { name: "Buscar notas" });

  await expect(search).toBeEnabled();
  await search.pressSequentially("POLITICA");
  await expect(page).toHaveURL("/posts?q=POLITICA");
  await expect(titles(page)).toHaveText(["Política de precios"]);
  await expect(page.getByText("1 de 3 notas")).toBeVisible();

  await search.fill("50%");
  await expect(page.getByText("Ninguna nota coincide.")).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);

  await search.fill("policiales un");
  await expect(titles(page)).toHaveText(["Policiales: un robo"]);

  await page.goto("/posts?q=poli");
  await expect(search).toHaveValue("poli");
  await expect(titles(page)).toHaveCount(2);
});

test("while the page starts, the search shows what the address searches and takes no typing", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "buscar-al-abrir", "admin");
  await savePost({ authorId: admin.id, title: "Política de precios" });
  await savePost({ authorId: admin.id, title: "Lluvia" });
  let startPage = () => {};
  const pageStarts = new Promise<void>((resolve) => {
    startPage = resolve;
  });
  await page.route("**/_next/static/**/*.js", async (route) => {
    await pageStarts;
    await route.continue();
  });
  await page.goto("/posts?q=poli", { waitUntil: "commit" });
  const search = page.getByRole("searchbox", { name: "Buscar notas" });

  await expect(search).toHaveValue("poli");
  await expect(search).toBeDisabled();
  startPage();
  await expect(search).toBeEnabled();
  await search.fill("lluvia");

  await expect(page).toHaveURL("/posts?q=lluvia");
  await expect(titles(page)).toHaveText(["Lluvia"]);
});

test("Filtros picks a state, several categories and several authors, in the address, and the button counts them", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "filtros", "admin");
  const ana = await saveTestStaff("ana", "guest");
  const beto = await saveTestStaff("beto", "guest");
  const cine = await saveCategory({ name: "Cine", slug: "cine" });
  const agro = await saveCategory({ name: "Agro", slug: "agro" });
  const turismo = await saveCategory({ name: "Turismo", slug: "turismo" });
  await savePost({
    authorId: ana.id,
    title: "Borrador de cine",
    categoryIds: [cine.id],
    createdAt: day("2025-03-05"),
  });
  await savePost({
    authorId: beto.id,
    title: "Cosecha récord",
    categoryIds: [agro.id],
    state: "published",
    createdAt: day("2025-03-04"),
  });
  await savePost({
    authorId: admin.id,
    title: "Temporada de turismo",
    categoryIds: [turismo.id],
    state: "changes",
    createdAt: day("2025-03-03"),
  });
  await savePost({
    authorId: ana.id,
    title: "Estreno",
    categoryIds: [cine.id, agro.id],
    state: "published",
    createdAt: day("2025-03-02"),
  });
  await page.goto("/posts");
  const filters = page.getByRole("button", { name: /^Filtros/ });

  await expect(filters).not.toHaveAttribute("data-active");
  await filters.click();
  const states = page.getByRole("group", { name: "Estado" });
  await expect(
    states.getByRole("button", { name: "Todas", pressed: true }),
  ).toBeVisible();

  await states.getByRole("button", { name: "Publicadas" }).click();
  await expect(page).toHaveURL("/posts?state=published");
  await expect(titles(page)).toHaveText(["Cosecha récord", "Estreno"]);

  await states.getByRole("button", { name: "Con cambios" }).click();
  await expect(titles(page)).toHaveText(["Temporada de turismo"]);

  await states.getByRole("button", { name: "Borradores" }).click();
  await expect(titles(page)).toHaveText(["Borrador de cine"]);

  await states.getByRole("button", { name: "Todas" }).click();
  await expect(page).toHaveURL("/posts");

  const categoryGroup = page.getByRole("group", { name: "Categorías" });
  await expect(categoryGroup.getByRole("checkbox")).toHaveCount(3);
  await categoryGroup
    .getByRole("searchbox", { name: "Buscar una categoría" })
    .fill("cin");
  await expect(categoryGroup.getByRole("checkbox")).toHaveCount(1);
  await categoryGroup.getByRole("checkbox", { name: "Cine" }).click();
  await expect(page).toHaveURL(`/posts?category=${cine.id}`);
  await categoryGroup
    .getByRole("searchbox", { name: "Buscar una categoría" })
    .fill("");
  await categoryGroup.getByRole("checkbox", { name: "Agro" }).click();
  await expect(page).toHaveURL(
    `/posts?category=${cine.id}&category=${agro.id}`,
  );
  await expect(titles(page)).toHaveText([
    "Borrador de cine",
    "Cosecha récord",
    "Estreno",
  ]);

  const authors = page.getByRole("group", { name: "Autor" });
  await authors.getByRole("checkbox", { name: "ana", exact: true }).click();
  await expect(titles(page)).toHaveText(["Borrador de cine", "Estreno"]);
  await authors.getByRole("checkbox", { name: "beto" }).click();
  await expect(titles(page)).toHaveText([
    "Borrador de cine",
    "Cosecha récord",
    "Estreno",
  ]);
  await expect(page.getByText("3 de 4 notas")).toBeVisible();
  await expect(filters).toHaveAttribute("data-active");
  await expect(filters).toHaveText("Filtros4");

  await page.reload();
  await expect(titles(page)).toHaveCount(3);
  await filters.click();
  await expect(
    page.getByRole("group", { name: "Autor" }).getByRole("checkbox", {
      name: "beto",
    }),
  ).toBeChecked();

  await page.getByRole("button", { name: "Quitar los filtros" }).click();
  await expect(page).toHaveURL("/posts");
  await expect(titles(page)).toHaveCount(4);
  await expect(filters).not.toHaveAttribute("data-active");
});

test("filters picked one after the other all stay, even when the list is slow to answer", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "filtros-rapidos", "admin");
  const cine = await saveCategory({ name: "Cine", slug: "cine" });
  const agro = await saveCategory({ name: "Agro", slug: "agro" });
  await savePost({
    authorId: admin.id,
    title: "Estreno",
    categoryIds: [cine.id],
  });
  await page.goto("/posts");
  await page.route(/category=/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.continue();
  });
  await page.getByRole("button", { name: /^Filtros/ }).click();
  const group = page.getByRole("group", { name: "Categorías" });

  await group.getByRole("checkbox", { name: "Cine" }).click();
  await group.getByRole("checkbox", { name: "Agro" }).click();

  await expect(page).toHaveURL(
    `/posts?category=${cine.id}&category=${agro.id}`,
  );
  await expect(group.getByRole("checkbox", { name: "Cine" })).toBeChecked();
  await expect(group.getByRole("checkbox", { name: "Agro" })).toBeChecked();
});

test("Ordenar sorts by creation date, and looks active away from Más recientes", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "ordenar-notas", "admin");
  await savePost({
    authorId: admin.id,
    title: "Bueno",
    createdAt: day("2025-03-02"),
    updatedAt: day("2025-03-09"),
  });
  await savePost({
    authorId: admin.id,
    title: "árbol caído",
    createdAt: day("2025-03-04"),
  });
  await savePost({
    authorId: admin.id,
    title: "Ciudad",
    createdAt: day("2025-03-03"),
  });
  await page.goto("/posts");
  const sort = page.getByRole("button", { name: "Ordenar", exact: true });

  await expect(titles(page)).toHaveText(["árbol caído", "Ciudad", "Bueno"]);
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
  await expect(page).toHaveURL("/posts?order=oldest");
  await expect(titles(page)).toHaveText(["Bueno", "Ciudad", "árbol caído"]);
  await expect(sort).toHaveAttribute("data-active");

  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Menú" })
    .getByRole("link", { name: "Notas" })
    .click();
  await sort.click();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL("/");
  await page.goForward();
  await expect(sort).toBeVisible();
  await expect(page.getByRole("menu")).toHaveCount(0);
});

test("20 posts fit on a page, and the pages keep the filters", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "paginas-notas", "admin");
  for (let i = 1; i <= 23; i++) {
    await savePost({
      authorId: admin.id,
      title: `Nota ${String(i).padStart(2, "0")}`,
      state: "published",
      createdAt: day(`2025-02-${String(i).padStart(2, "0")}`),
    });
  }
  await savePost({ authorId: admin.id, title: "Un borrador" });
  await page.goto("/posts?state=published");
  const pages = page.getByRole("navigation", { name: "Páginas" });

  await expect(titles(page)).toHaveCount(20);
  await expect(page.getByText("23 de 24 notas")).toBeVisible();

  await pages.getByRole("link", { name: "2" }).click();
  await expect(page).toHaveURL("/posts?state=published&page=2");
  await expect(titles(page)).toHaveText(["Nota 03", "Nota 02", "Nota 01"]);
  // Off at the last page, and Enter on it stays there.
  await expect(
    pages.getByRole("link", { name: "Página siguiente" }),
  ).toHaveAttribute("href", "/posts?state=published&page=2");

  await page.getByRole("searchbox", { name: "Buscar notas" }).fill("nota 1");
  await expect(page).toHaveURL("/posts?state=published&q=nota+1");
  await expect(titles(page)).toHaveCount(10);
});

test("many pages fit their frame, and each one opens at its top", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "muchas-paginas", "admin");
  await db.insert(posts).values(
    Array.from({ length: 600 }, (_, i) => ({
      authorId: Number(admin.id),
      title: `Nota ${i}`,
    })),
  );
  const next = page.getByRole("link", { name: "Página siguiente" });
  const rows = page.getByRole("link", { name: /^Nota \d+$/ });

  for (const width of [390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    for (const number of [1, 15, 30]) {
      await page.goto(`/posts?page=${number}`);
      // How far it sticks out of the list's foot, which the frame clips.
      const cut = await next.evaluate((link) => {
        const foot = link.closest("nav")!.parentElement!;
        return (
          link.getBoundingClientRect().right -
          foot.getBoundingClientRect().right
        );
      });
      expect(cut, `page ${number} at ${width} px`).toBeLessThanOrEqual(0);
    }
  }

  // On a phone the page scrolls, and on a laptop the rows do.
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/posts");
    await expect(rows).toHaveCount(20);
    await rows.last().scrollIntoViewIfNeeded();
    await next.click();

    await expect(page).toHaveURL("/posts?page=2");
    await expect(rows.first(), `at ${width} px`).toBeInViewport({ ratio: 1 });
  }
});

test("a search from page 2 leaves that page, even on a busy computer", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "buscar-desde-2", "admin");
  for (let i = 1; i <= 21; i++) {
    await savePost({ authorId: admin.id, title: `Nota ${i}` });
  }
  // A busy computer takes a moment between setting one timer and the next.
  await page.addInitScript(() => {
    const setTimer = window.setTimeout;
    window.setTimeout = ((...timer: Parameters<typeof setTimer>) => {
      const id = setTimer(...timer);
      const end = performance.now() + 50;
      while (timer[1] && performance.now() < end);
      return id;
    }) as typeof setTimer;
  });
  await page.goto("/posts?page=2");
  await expect(titles(page)).toHaveCount(1);
  const searchedPages: (string | null)[] = [];
  page.on("request", (request) => {
    const params = new URL(request.url()).searchParams;
    if (params.has("q")) searchedPages.push(params.get("page"));
  });

  await page.getByRole("searchbox", { name: "Buscar notas" }).fill("nota 21");

  await expect(page).toHaveURL("/posts?q=nota+21");
  await expect(titles(page)).toHaveText(["Nota 21"]);
  expect(searchedPages).not.toContain("2");
});

test("the page marked is the one on screen while a search is on its way", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "pagina-marcada", "admin");
  for (let i = 1; i <= 21; i++) {
    await savePost({ authorId: admin.id, title: `Nota ${i}` });
  }
  await page.goto("/posts?page=2");
  const pages = page.getByRole("navigation", { name: "Páginas" });
  await expect(titles(page)).toHaveCount(1);
  await page.route(/\/posts\?/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.continue();
  });

  await page.getByRole("searchbox", { name: "Buscar notas" }).fill("nota");
  await expect(pages.getByRole("link", { name: "2" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(titles(page)).toHaveCount(1);

  await expect(page).toHaveURL("/posts?q=nota");
  await expect(titles(page)).toHaveCount(20);
  await expect(pages.getByRole("link", { name: "1" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("a whole row opens a draft where it is written, and a published post on its summary", async ({
  context,
  page,
}) => {
  const admin = await logInBrowser(context, "filas", "admin");
  const draft = await savePost({
    authorId: admin.id,
    title: "Un borrador",
    createdAt: day("2025-03-03"),
  });
  const published = await savePost({
    authorId: admin.id,
    title: "Una publicada",
    state: "published",
    createdAt: day("2025-03-02"),
  });
  await page.goto("/posts");

  const draftRow = page.getByRole("row").nth(1);
  const { width } = (await draftRow.boundingBox())!;
  await draftRow.click({ position: { x: width - 10, y: 10 } });
  await expect(page).toHaveURL(`/posts/${draft.id}/edit`);
  await expect(page.getByRole("textbox", { name: "Título" })).toHaveValue(
    "Un borrador",
  );

  await page.goto("/posts");
  await page
    .getByRole("row")
    .nth(2)
    .click({ position: { x: 10, y: 10 } });
  await expect(page).toHaveURL(`/posts/${published.id}`);
});

test("on a phone the rows are cards with the author's first name", async ({
  context,
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const admin = await logInBrowser(context, "tarjetas", "admin");
  await savePost({
    authorId: admin.id,
    title: "Corte de agua",
    state: "published",
    updatedAt: day("2025-03-02"),
  });

  await page.goto("/posts");

  await expect(page.getByRole("table")).toBeHidden();
  await expect(
    page.getByRole("listitem").filter({ hasText: "Corte de agua" }),
  ).toHaveText("Corte de aguaSin categoríasPublicadatarjetas · 2 mar 2025");
  // A tablet with the menu open has no room for the table either.
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(page.getByRole("table")).toBeHidden();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
