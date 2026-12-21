import { updateTag } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import { categories, categoryOldSlugs } from "@/lib/db/schema";

import { saveCategory, savedOldSlugs } from "../../../tests/helpers/categories";
import { logInToRequest } from "../../../tests/helpers/nextRequest";

import { deleteCategory } from "./deleteCategory";

vi.mock("next/headers", () => import("../../../tests/helpers/nextRequest"));
vi.mock("next/cache", () => ({ updateTag: vi.fn() }));

beforeEach(async () => {
  await db.delete(categories);
  await db.delete(user);
  await logInToRequest("admin@botica.test", "admin");
  vi.mocked(updateTag).mockClear();
});

function savedSlugs() {
  return db.query.categories.findMany({
    columns: { slug: true },
    orderBy: { slug: "asc" },
  });
}

describe("deleteCategory", () => {
  it("deletes the category with its old addresses, keeps the others and refreshes the categories", async () => {
    const { id } = await saveCategory({ name: "Interior", slug: "interior" });
    const other = await saveCategory({ name: "Turismo", slug: "turismo" });
    await db.insert(categoryOldSlugs).values([
      { slug: "campo", categoryId: id },
      { slug: "viajes", categoryId: other.id },
    ]);

    const result = await deleteCategory(id);

    expect(result).toEqual({});
    expect(await savedSlugs()).toEqual([{ slug: "turismo" }]);
    expect(await savedOldSlugs()).toEqual([
      { slug: "viajes", categoryId: other.id },
    ]);
    expect(vi.mocked(updateTag).mock.calls).toEqual([["categories"]]);
  });

  it("answers not found for a category that no longer exists", async () => {
    const { id } = await saveCategory({ name: "Turismo", slug: "turismo" });
    await db.delete(categories);
    await saveCategory({ name: "Interior", slug: "interior" });

    await expect(deleteCategory(id)).rejects.toMatchObject({
      digest: "NEXT_HTTP_ERROR_FALLBACK;404",
    });
    expect(await savedSlugs()).toEqual([{ slug: "interior" }]);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("refuses an Invitado and changes nothing", async () => {
    const { id } = await saveCategory({ name: "Interior", slug: "interior" });
    await db.insert(categoryOldSlugs).values({ slug: "campo", categoryId: id });
    await logInToRequest("invitado@botica.test", "guest");

    const result = await deleteCategory(id);

    expect(result).toEqual({ serverError: "No tiene permiso" });
    expect(await savedSlugs()).toEqual([{ slug: "interior" }]);
    expect(await savedOldSlugs()).toEqual([{ slug: "campo", categoryId: id }]);
    expect(updateTag).not.toHaveBeenCalled();
  });
});
