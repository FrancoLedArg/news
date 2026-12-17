import { headers } from "next/headers";
import { forbidden, redirect } from "next/navigation";
import { cache } from "react";

import { auth } from ".";

// Cached apart from the role: cache() keeps one result per argument, and one request should ask once.
const readSession = cache(async () =>
  auth.api.getSession({ headers: await headers() }),
);

export async function requireAuth(role?: "admin") {
  const session = await readSession();
  if (!session) redirect("/login");
  if (role && session.user.role !== role) forbidden();
  return session;
}
