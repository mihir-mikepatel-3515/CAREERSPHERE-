import { NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, verifySessionToken } from "@/lib/authToken";

const PUBLIC_AUTH_PATHS = new Set(["/login", "/signin", "/register"]);

export async function proxy(request) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  // 1. Protect Candidate Workspace (member or admin roles)
  if (pathname.startsWith("/candidate")) {
    if (!session) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", `${pathname}${search || ""}`);
      return NextResponse.redirect(loginUrl);
    }

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-cs-user-id", String(session.userId));
    requestHeaders.set("x-cs-user-role", String(session.role || "member"));
    requestHeaders.set("x-cs-user-plan", String(session.plan || "free"));
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // 2. Protect Admin Portal (admin role strictly required, except /admin/login)
  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    if (!session || session.role !== "admin") {
      const adminLoginUrl = new URL("/admin/login", request.url);
      return NextResponse.redirect(adminLoginUrl);
    }

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-cs-user-id", String(session.userId));
    requestHeaders.set("x-cs-user-role", "admin");
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // 3. Redirect already-authenticated members away from /login, /signin, /register
  if (PUBLIC_AUTH_PATHS.has(pathname) && session?.role === "member") {
    const requestedNext = request.nextUrl.searchParams.get("next");
    const safeTarget =
      requestedNext && requestedNext.startsWith("/") && !requestedNext.startsWith("//")
        ? requestedNext
        : "/candidate/dashboard";
    return NextResponse.redirect(new URL(safeTarget, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/candidate/:path*", "/admin/:path*", "/login", "/signin", "/register"],
};
