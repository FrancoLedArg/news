import { test, type BrowserContext } from "@playwright/test";

import { saveStaff, testHelpers } from "./testAuth";

// Each test's staff get an email of their own, as Playwright's "Give each test its own backend data" shows.
export function saveTestStaff(name: string, role?: "admin" | "guest") {
  return saveStaff(`${name}-${test.info().testId}@botica.test`, role, name);
}

// Better Auth's test-utils way into the admin: a staff member with a session cookie, no email.
export async function logInBrowser(
  context: BrowserContext,
  name: string,
  role: "admin" | "guest" = "guest",
) {
  const staff = await saveTestStaff(name, role);
  const test = await testHelpers();
  await context.addCookies(
    await test.getCookies({ userId: staff.id, domain: "admin.localhost" }),
  );
  return staff;
}
