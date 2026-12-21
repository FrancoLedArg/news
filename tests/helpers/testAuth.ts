import { betterAuth } from "better-auth";
import { symmetricDecrypt } from "better-auth/crypto";
import { testUtils } from "better-auth/plugins";

import { authOptions, loginPlugins } from "@/lib/auth";

// The app's own config plus Better Auth's test helpers, which never ship in the app.
export const testAuth = betterAuth({
  ...authOptions,
  plugins: [...loginPlugins, testUtils({ captureOTP: true })],
});

export async function testHelpers() {
  return (await testAuth.$context).test;
}

// Staff are written through Better Auth's test helpers, as its test-utils docs show.
export async function saveStaff(
  email: string,
  role?: "admin" | "guest",
  name = email.split("@")[0],
) {
  const test = await testHelpers();
  return test.saveUser(
    test.createUser({
      email,
      name,
      emailVerified: true,
      ...(role ? { role } : {}),
    }),
  );
}

// testUtils captures the code as stored, and the app stores it encrypted.
export async function capturedLoginCode(email: string) {
  const context = await testAuth.$context;
  const stored = context.test.getOTP?.(email);
  if (!stored) return undefined;
  return symmetricDecrypt({ key: context.secretConfig, data: stored });
}
