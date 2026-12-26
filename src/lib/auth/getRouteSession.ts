import { headers } from "next/headers";

import { auth } from ".";

// For our own route handlers, which skip the checks Better Auth's handler makes.
export async function getRouteSession(request: Request) {
  const origin = request.headers.get("origin");
  const authContext = await auth.$context;
  if (!origin || !authContext.isTrustedOrigin(origin)) {
    return new Response(null, { status: 403 });
  }

  const session = await auth.api.getSession({ headers: await headers() });
  return session ?? new Response(null, { status: 401 });
}
