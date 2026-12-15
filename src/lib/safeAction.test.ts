import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  logInToRequest,
  logOutOfRequest,
} from "../../tests/helpers/nextRequest";

import { actionClient, authActionClient } from "./safeAction";

vi.mock("next/headers", () => import("../../tests/helpers/nextRequest"));

beforeEach(() => {
  logOutOfRequest();
  vi.restoreAllMocks();
});

describe("actionClient", () => {
  it("logs an unexpected error and answers staff with a general message", async () => {
    const logged = vi.spyOn(console, "error");
    const broken = actionClient.action(async () => {
      throw new Error("database down");
    });

    const result = await broken();

    expect(result.serverError).toBe(
      "Ocurrió un error inesperado. Inténtelo de nuevo.",
    );
    expect(logged).toHaveBeenCalled();
  });
});

describe("authActionClient", () => {
  const whoAmI = authActionClient.action(
    async ({ ctx }) => ctx.auth.user.email,
  );

  it("sends a caller with no session to the login screen", async () => {
    await expect(whoAmI()).rejects.toMatchObject({
      digest: expect.stringContaining(";/login;"),
    });
  });

  it("runs the action for a logged-in staff member", async () => {
    await logInToRequest("eva@botica.test");

    const result = await whoAmI();

    expect(result.data).toBe("eva@botica.test");
  });
});
