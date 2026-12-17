import { NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, verifySessionToken } from "@/lib/authToken";
import { refreshSupabaseSession } from "@/lib/supabase/proxy";
import { resolveSupabaseRole } from "@/lib/supabase/userMapper";

const PUBLIC_AUTH_PATHS = new Set(["/login", "/signin", "/register"]);

function copySupabaseCookies(sourceResponse, targetResponse) {
  sourceResponse.cookies.getAll().forEach((cookie) => {
    targetResponse.cookies.set(cookie);
  });
  return targetResponse;
}

export async function proxy(request) {
  const { supabaseResponse, user: supabaseUser } = await refreshSupabaseSession(request);

  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const legacySession = token ? await verifySessionToken(token) : null;

  const activeUserId = supabaseUser?.id || legacySession?.userId || "";
  const activeRole = supabaseUser
    ? resolveSupabaseRole(supabaseUser)
    : legacySession?.role === "admin"
      ? "admin"
      : legacySession
        ? "member"
        : "";
  const isAuthenticated = Boolean(activeUserId);

  // 1. Protect Candidate Workspace (authenticated Supabase member or admin)
  if (pathname.startsWith("/candidate")) {
    if (!isAuthenticated) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", `${pathname}${search || ""}`);
      return copySupabaseCookies(supabaseResponse, NextResponse.redirect(loginUrl));
    }

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-cs-user-id", String(activeUserId));
    requestHeaders.set("x-cs-user-role", String(activeRole || "member"));
    return copySupabaseCookies(
      supabaseResponse,
      NextResponse.next({ request: { headers: requestHeaders } })
    );
  }

  // 2. Protect Admin Portal (admin role strictly required, except /admin/login)
  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    if (!isAuthenticated || activeRole !== "admin") {
      const adminLoginUrl = new URL("/admin/login", request.url);
      return copySupabaseCookies(supabaseResponse, NextResponse.redirect(adminLoginUrl));
    }

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-cs-user-id", String(activeUserId));
    requestHeaders.set("x-cs-user-role", "admin");
    return copySupabaseCookies(
      supabaseResponse,
      NextResponse.next({ request: { headers: requestHeaders } })
    );
  }

  // 3. Redirect already-authenticated members away from /login, /signin, /register
  if (PUBLIC_AUTH_PATHS.has(pathname) && isAuthenticated && activeRole === "member") {
    const requestedNext = request.nextUrl.searchParams.get("next");
    const safeTarget =
      requestedNext && requestedNext.startsWith("/") && !requestedNext.startsWith("//")
        ? requestedNext
        : "/candidate/dashboard";
    return copySupabaseCookies(
      supabaseResponse,
      NextResponse.redirect(new URL(safeTarget, request.url))
    );
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
