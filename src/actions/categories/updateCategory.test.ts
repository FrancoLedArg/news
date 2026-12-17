import { updateTag } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import { categories, categoryOldSlugs } from "@/lib/db/schema";

import { logInToRequest } from "../../../tests/helpers/nextRequest";

import { updateCategory } from "./updateCategory";

vi.mock("next/headers", () => import("../../../tests/helpers/nextRequest"));
vi.mock("next/cache", () => ({ updateTag: vi.fn() }));

beforeEach(async () => {
  await db.delete(categories);
  await db.delete(user);
  await logInToRequest("admin@botica.test", "admin");
  vi.mocked(updateTag).mockClear();
});

async function saveCategory(values: typeof categories.$inferInsert) {
  const [saved] = await db.insert(categories).values(values).returning();
  return saved!;
}

function savedCategories() {
  return db
    .select({
      name: categories.name,
      description: categories.description,
      slug: categories.slug,
    })
    .from(categories)
    .orderBy(categories.slug);
}

function savedOldSlugs() {
  return db
    .select({
      slug: categoryOldSlugs.slug,
      categoryId: categoryOldSlugs.categoryId,
    })
    .from(categoryOldSlugs)
    .orderBy(categoryOldSlugs.slug);
}

describe("updateCategory", () => {
  it("moves the address with the name, keeps the old one and refreshes the categories", async () => {
    const { id } = await saveCategory({ name: "Politca", slug: "politca" });

    const result = await updateCategory(id, {
      name: "  Política ",
      description: " Los partidos. ",
    });

    expect(result).toEqual({});
    expect(await savedCategories()).toEqual([
      { name: "Política", description: "Los partidos.", slug: "politica" },
    ]);
    expect(await savedOldSlugs()).toEqual([
      { slug: "politca", categoryId: id },
    ]);
    expect(vi.mocked(updateTag).mock.calls).toEqual([["categories"]]);
  });

  it("stores no old address when the name changes but the address doesn't", async () => {
    const { id } = await saveCategory({ name: "deportes", slug: "deportes" });

    const result = await updateCategory(id, {
      name: "Deportes",
      description: "",
    });

    expect(result).toEqual({});
    expect(await savedCategories()).toEqual([
      { name: "Deportes", description: null, slug: "deportes" },
    ]);
    expect(await savedOldSlugs()).toEqual([]);
  });

  it("goes back to an earlier name, whose address stops being an old one", async () => {
    const { id } = await saveCategory({ name: "Interior", slug: "interior" });
    await db.insert(categoryOldSlugs).values({ slug: "campo", categoryId: id });

    const result = await updateCategory(id, { name: "Campo", description: "" });

    expect(result).toEqual({});
    expect(await savedCategories()).toMatchObject([{ slug: "campo" }]);
    expect(await savedOldSlugs()).toEqual([
      { slug: "interior", categoryId: id },
    ]);
  });

  it("takes an address that is only another category's old one", async () => {
    const other = await saveCategory({ name: "Interior", slug: "interior" });
    await db.insert(categoryOldSlugs).values([
      { slug: "campo", categoryId: other.id },
      { slug: "pueblos", categoryId: other.id },
    ]);
    const { id } = await saveCategory({ name: "Agro", slug: "agro" });

    const result = await updateCategory(id, { name: "Campo", description: "" });

    expect(result).toEqual({});
    expect(await savedOldSlugs()).toEqual([
      { slug: "agro", categoryId: id },
      { slug: "pueblos", categoryId: other.id },
    ]);
  });

  it("refuses a name whose address another category has, and changes nothing", async () => {
    await saveCategory({ name: "Política", slug: "politica" });
    const { id } = await saveCategory({ name: "Partidos", slug: "partidos" });

    const result = await updateCategory(id, {
      name: "POLITICA",
      description: "Los partidos.",
    });

    expect(result).toEqual({
      validationErrors: {
        name: { _errors: ["Ya existe una categoría con ese nombre."] },
      },
    });
    expect(await savedCategories()).toEqual([
      { name: "Partidos", description: null, slug: "partidos" },
      { name: "Política", description: null, slug: "politica" },
    ]);
    expect(await savedOldSlugs()).toEqual([]);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("refuses a category that no longer exists", async () => {
    const { id } = await saveCategory({ name: "Turismo", slug: "turismo" });
    await db.delete(categories);

    const result = await updateCategory(id, {
      name: "Viajes",
      description: "",
    });

    expect(result).toEqual({ serverError: "La categoría ya no existe." });
    expect(await savedCategories()).toEqual([]);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("refuses a name without letters or numbers", async () => {
    const { id } = await saveCategory({ name: "Turismo", slug: "turismo" });

    const result = await updateCategory(id, { name: "¡!", description: "" });

    expect(result).toEqual({
      validationErrors: {
        name: { _errors: ["El nombre debe tener letras o números."] },
      },
    });
    expect(await savedCategories()).toMatchObject([{ name: "Turismo" }]);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("refuses an Invitado and changes nothing", async () => {
    const { id } = await saveCategory({ name: "Turismo", slug: "turismo" });
    await logInToRequest("invitado@botica.test", "guest");

    const result = await updateCategory(id, {
      name: "Viajes",
      description: "Rutas.",
    });

    expect(result).toEqual({ serverError: "No tiene permiso" });
    expect(await savedCategories()).toEqual([
      { name: "Turismo", description: null, slug: "turismo" },
    ]);
    expect(await savedOldSlugs()).toEqual([]);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("loses its old addresses when it is deleted", async () => {
    const { id } = await saveCategory({ name: "Interior", slug: "interior" });
    await db.insert(categoryOldSlugs).values({ slug: "campo", categoryId: id });

    await db.delete(categories);

    expect(await savedOldSlugs()).toEqual([]);
  });
});
