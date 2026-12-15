import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  logInToRequest,
  logOutOfRequest,
} from "../../../tests/helpers/nextRequest";

import { requireAuth } from "./requireAuth";

vi.mock("next/headers", () => import("../../../tests/helpers/nextRequest"));

beforeEach(() => {
  logOutOfRequest();
});

describe("requireAuth", () => {
  it("sends a visitor with no session to the login screen", async () => {
    await expect(requireAuth()).rejects.toMatchObject({
      digest: expect.stringContaining(";/login;"),
    });
  });

  it("returns the session of a logged-in staff member", async () => {
    await logInToRequest("dora@botica.test");

    const session = await requireAuth();

    expect(session.user.email).toBe("dora@botica.test");
  });
});
