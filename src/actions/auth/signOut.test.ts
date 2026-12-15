import { describe, expect, it, vi } from "vitest";

import { auth } from "@/lib/auth";

import { headers, logInToRequest } from "../../../tests/helpers/nextRequest";

import { signOut } from "./signOut";

vi.mock("next/headers", () => import("../../../tests/helpers/nextRequest"));

describe("signOut", () => {
  it("ends the staff member's session and sends them to the login screen", async () => {
    await logInToRequest("fede@botica.test");

    await expect(signOut()).rejects.toMatchObject({
      digest: expect.stringContaining(";/login;"),
    });

    expect(await auth.api.getSession({ headers: await headers() })).toBeNull();
  });
});
