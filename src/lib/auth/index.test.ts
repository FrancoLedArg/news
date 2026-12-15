import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/lib/db";
import { user } from "@/lib/db/authSchema";

import {
  capturedLoginCode,
  saveStaff,
  testAuth,
  testHelpers,
} from "../../../tests/helpers/testAuth";

async function askForCode(email: string) {
  await testAuth.api.sendVerificationOTP({ body: { email, type: "sign-in" } });
  return capturedLoginCode(email);
}

beforeEach(async () => {
  (await testHelpers()).clearOTPs?.();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("logging in with an email code", () => {
  it("signs a staff member in with the code they were sent", async () => {
    await saveStaff("ana@botica.test");
    const code = await askForCode("ana@botica.test");

    const result = await testAuth.api.signInEmailOTP({
      body: { email: "ana@botica.test", otp: code! },
    });

    expect(result.user.email).toBe("ana@botica.test");
    expect(result.token).toBeTruthy();
  });

  it("refuses a wrong code", async () => {
    await saveStaff("beto@botica.test");
    await askForCode("beto@botica.test");

    await expect(
      testAuth.api.signInEmailOTP({
        body: { email: "beto@botica.test", otp: "000000" },
      }),
    ).rejects.toMatchObject({ body: { code: "INVALID_OTP" } });
  });

  it("stops accepting a code after 3 wrong tries", async () => {
    await saveStaff("carla@botica.test");
    const code = await askForCode("carla@botica.test");
    const wrong = code === "000000" ? "111111" : "000000";

    for (let attempt = 0; attempt < 3; attempt++) {
      await testAuth.api
        .signInEmailOTP({ body: { email: "carla@botica.test", otp: wrong } })
        .catch(() => undefined);
    }

    await expect(
      testAuth.api.signInEmailOTP({
        body: { email: "carla@botica.test", otp: code! },
      }),
    ).rejects.toMatchObject({ body: { code: "TOO_MANY_ATTEMPTS" } });
  });

  it("sends no email to an unknown address and creates nobody", async () => {
    const devMail = vi.spyOn(console, "info");

    const result = await testAuth.api.sendVerificationOTP({
      body: { email: "nadie@botica.test", type: "sign-in" },
    });

    expect(result).toEqual({ success: true });
    expect(devMail).not.toHaveBeenCalled();
    const context = await testAuth.$context;
    expect(
      await context.internalAdapter.findUserByEmail("nadie@botica.test"),
    ).toBeNull();
  });
});

describe("the first staff member", () => {
  beforeEach(async () => {
    await db.delete(user);
  });

  it("is created from FIRST_STAFF_EMAIL when there is no staff yet", async () => {
    const code = await askForCode("primera@botica.test");

    const result = await testAuth.api.signInEmailOTP({
      body: { email: "primera@botica.test", otp: code! },
    });

    expect(result.user).toMatchObject({
      email: "primera@botica.test",
      name: "primera",
    });
  });

  it("is not created when staff already exist", async () => {
    await saveStaff("ana@botica.test");

    await askForCode("primera@botica.test");

    const context = await testAuth.$context;
    expect(
      await context.internalAdapter.findUserByEmail("primera@botica.test"),
    ).toBeNull();
  });
});
