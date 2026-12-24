import { updateTag } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import { categories, categoryOldSlugs } from "@/lib/db/schema";

import { logInToRequest } from "../../../tests/helpers/nextRequest";

import { createCategory } from "./createCategory";

vi.mock("next/headers", () => import("../../../tests/helpers/nextRequest"));
vi.mock("next/cache", () => ({ updateTag: vi.fn() }));

beforeEach(async () => {
  await db.delete(categories);
  await db.delete(user);
  await logInToRequest("admin@botica.test", "admin");
  vi.mocked(updateTag).mockClear();
});

describe("createCategory", () => {
  it("saves the trimmed data with its address and refreshes the categories", async () => {
    const result = await createCategory({
      name: "  ¡Interior Provincial & Campaña! ",
      description: " Los pueblos. ",
    });

    const saved = await db.query.categories.findMany();
    expect(result).toEqual({ data: { id: saved[0]!.id } });
    expect(saved).toMatchObject([
      {
        name: "¡Interior Provincial & Campaña!",
        description: "Los pueblos.",
        slug: "interior-provincial-campana",
      },
    ]);
    expect(vi.mocked(updateTag).mock.calls).toEqual([["categories"]]);
  });

  it("drops the NUL characters a pasted text can carry, which the database refuses", async () => {
    await createCategory({
      name: "Depor\u0000tes",
      description: "Todo\u0000 el fútbol",
    });

    expect(await db.query.categories.findMany()).toMatchObject([
      { name: "Deportes", description: "Todo el fútbol" },
    ]);
  });

  it("stores an empty description as empty", async () => {
    await createCategory({ name: "Deportes", description: "   " });

    expect(await db.query.categories.findMany()).toMatchObject([
      { name: "Deportes", description: null },
    ]);
  });

  it("accepts a description of exactly 160 characters", async () => {
    await createCategory({ name: "Deportes", description: "a".repeat(160) });

    expect(await db.$count(categories)).toBe(1);
  });

  it.each([
    {
      why: "an empty name",
      input: { name: "   ", description: "" },
      validationErrors: { name: { _errors: ["Escriba el nombre."] } },
    },
    {
      why: "a name without letters or numbers",
      input: { name: "¡¿...?!", description: "" },
      validationErrors: {
        name: { _errors: ["El nombre debe tener letras o números."] },
      },
    },
    {
      why: "a name over 60 characters",
      input: { name: "a".repeat(61), description: "" },
      validationErrors: {
        name: { _errors: ["El nombre puede tener hasta 60 caracteres."] },
      },
    },
    {
      why: "a description over 160 characters",
      input: { name: "Deportes", description: "a".repeat(161) },
      validationErrors: {
        description: {
          _errors: ["La descripción puede tener hasta 160 caracteres."],
        },
      },
    },
  ])("refuses $why", async ({ input, validationErrors }) => {
    const result = await createCategory(input);

    expect(result).toEqual({ validationErrors });
    expect(await db.$count(categories)).toBe(0);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it.each(["Política", "politica", "  POLÍTICA!  ", "Pol\u200Bítica"])(
    "refuses %j when another category has its address",
    async (name) => {
      await db
        .insert(categories)
        .values({ name: "Política", slug: "politica" });

      const result = await createCategory({ name, description: "" });

      expect(result).toEqual({
        validationErrors: {
          name: { _errors: ["Ya existe una categoría con ese nombre."] },
        },
      });
      expect(await db.$count(categories)).toBe(1);
      expect(updateTag).not.toHaveBeenCalled();
    },
  );

  it("takes an address that is only another category's old one", async () => {
    const [interior] = await db
      .insert(categories)
      .values({ name: "Interior", slug: "interior" })
      .returning();
    await db.insert(categoryOldSlugs).values([
      { slug: "campo", categoryId: interior!.id },
      { slug: "pueblos", categoryId: interior!.id },
    ]);

    const result = await createCategory({ name: "Campo", description: "" });

    expect(result).toEqual({ data: { id: expect.any(Number) } });
    expect(
      await db.query.categories.findMany({ orderBy: { slug: "asc" } }),
    ).toMatchObject([{ slug: "campo" }, { slug: "interior" }]);
    expect(await db.query.categoryOldSlugs.findMany()).toMatchObject([
      { slug: "pueblos", categoryId: interior!.id },
    ]);
  });

  it("refuses an Invitado and saves nothing", async () => {
    await logInToRequest("invitado@botica.test", "guest");

    const result = await createCategory({ name: "Deportes", description: "" });

    expect(result).toEqual({ serverError: "No tiene permiso" });
    expect(await db.$count(categories)).toBe(0);
    expect(updateTag).not.toHaveBeenCalled();
  });
});
