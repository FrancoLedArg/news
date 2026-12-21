import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";

import { logInToRequest } from "../../tests/helpers/nextRequest";

import { getAuthorOptions } from "./staff";

vi.mock("next/headers", () => import("../../tests/helpers/nextRequest"));

beforeEach(async () => {
  await db.delete(user);
});

describe("getAuthorOptions", () => {
  it("gives an Administrador every staff member", async () => {
    const admin = await logInToRequest("admin@botica.test", "admin");

    expect(await getAuthorOptions()).toEqual([
      { value: Number(admin.id), label: "admin" },
    ]);
  });

  it("gives an Invitado nobody", async () => {
    await logInToRequest("invitado@botica.test", "guest");

    expect(await getAuthorOptions()).toEqual([]);
  });
});
