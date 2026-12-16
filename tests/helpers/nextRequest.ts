import { saveStaff, testHelpers } from "./testAuth";

// Stands in for next/headers outside a request: the only mock, carrying the session.
let requestHeaders = new Headers();

export async function headers() {
  return requestHeaders;
}

export async function cookies() {
  return {
    get: () => undefined,
    getAll: () => [],
    has: () => false,
    set: () => undefined,
    delete: () => undefined,
  };
}

export function logOutOfRequest() {
  requestHeaders = new Headers();
}

export async function logInToRequest(
  email: string,
  role: "admin" | "guest" = "guest",
) {
  const staff = await saveStaff(email, role);
  const test = await testHelpers();
  requestHeaders = await test.getAuthHeaders({ userId: staff.id });
  return staff;
}
