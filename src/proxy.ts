import { NextResponse, type NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isApi = pathname === "/api" || pathname.startsWith("/api/");

  if (request.headers.get("host")?.startsWith("admin.")) {
    if (isApi) return NextResponse.next();
    const adminPath = `/admin${pathname === "/" ? "" : pathname}${search}`;
    return NextResponse.rewrite(new URL(adminPath, request.url));
  }

  // The admin and its API answer only on the admin address, where the login cookie lives.
  if (isApi || pathname === "/admin" || pathname.startsWith("/admin/")) {
    return NextResponse.rewrite(new URL("/_not-found", request.url));
  }
}

export const config = {
  matcher: [
    // The proxy cuts a body at 10 MB, so an upload goes around it; the photos are the same on both addresses.
    "/((?!_next/|media/|api/images$).*)",
    // On the main address the upload is a 404 like the rest of the API.
    {
      source: "/api/images",
      missing: [{ type: "header", key: "host", value: "admin\\..*" }],
    },
  ],
};
