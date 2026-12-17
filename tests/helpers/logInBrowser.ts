import type { BrowserContext } from "@playwright/test";

import { saveStaff, testHelpers } from "./testAuth";

// Better Auth's test-utils way into the admin: a staff member with a session cookie, no email.
export async function logInBrowser(
  context: BrowserContext,
  email: string,
  role: "admin" | "guest" = "guest",
) {
  const staff = await saveStaff(email, role);
  const test = await testHelpers();
  await context.addCookies(
    await test.getCookies({ userId: staff.id, domain: "admin.localhost" }),
  );
  return staff;
}
