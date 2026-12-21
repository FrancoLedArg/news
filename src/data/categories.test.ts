import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";
import { categories } from "@/lib/db/schema";

import { saveCategory } from "../../tests/helpers/categories";
import { logInToRequest } from "../../tests/helpers/nextRequest";

import {
  getCategoriesList,
  getCategory,
  getCategoryOptions,
} from "./categories";

vi.mock("next/headers", () => import("../../tests/helpers/nextRequest"));

beforeEach(async () => {
  await db.delete(categories);
  await db.delete(user);
});

describe("an Invitado", () => {
  beforeEach(async () => {
    await logInToRequest("invitado@botica.test", "guest");
  });

  it("is refused the categories list", async () => {
    await expect(
      getCategoriesList({ q: "", order: "newest", page: 1 }),
    ).rejects.toThrow(/forbidden/);
  });

  it("gets no category", async () => {
    const { id } = await saveCategory({ name: "Cine", slug: "cine" });

    expect(await getCategory(id)).toBeUndefined();
  });

  it("gets the options to filter posts, A to Z", async () => {
    await saveCategory({ name: "Turismo", slug: "turismo" });
    await saveCategory({ name: "Ámbito rural", slug: "ambito-rural" });

    expect((await getCategoryOptions()).map(({ label }) => label)).toEqual([
      "Ámbito rural",
      "Turismo",
    ]);
  });
});

describe("an Administrador", () => {
  it("gets a category, and nothing for an unknown one", async () => {
    await logInToRequest("admin@botica.test", "admin");
    const { id } = await saveCategory({ name: "Cine", slug: "cine" });

    expect(await getCategory(id)).toMatchObject({ name: "Cine" });
    expect(await getCategory(id + 1)).toBeUndefined();
  });
});
