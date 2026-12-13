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
  matcher: ["/((?!_next/).*)"],
};
