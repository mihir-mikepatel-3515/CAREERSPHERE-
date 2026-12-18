import { NextResponse } from "next/server";
import { refreshSupabaseSession } from "@/lib/supabase/proxy";
import { resolveSupabaseRole } from "@/lib/supabase/userMapper";

const PUBLIC_AUTH_PATHS = new Set(["/login", "/signin", "/register"]);

function copySupabaseCookies(sourceResponse, targetResponse) {
  targetResponse.headers.set("Cache-Control", "private, no-store");
  sourceResponse.cookies.getAll().forEach((cookie) => {
    targetResponse.cookies.set(cookie);
  });
  return targetResponse;
}

export async function proxy(request) {
  const { supabaseResponse, user: supabaseUser } = await refreshSupabaseSession(request);

  const { pathname, search } = request.nextUrl;
  const activeUserId = supabaseUser?.id || "";
  const activeRole = supabaseUser ? resolveSupabaseRole(supabaseUser) : "";
  const isAuthenticated = Boolean(activeUserId);

  if (pathname.startsWith("/api/")) {
    supabaseResponse.headers.set("Cache-Control", "private, no-store");
    if (pathname.startsWith("/api/admin/") && activeRole !== "admin") {
      return copySupabaseCookies(supabaseResponse, NextResponse.json(
        { success: false, message: isAuthenticated ? "Access denied." : "Administrator sign-in required." },
        { status: isAuthenticated ? 403 : 401 }
      ));
    }
    return supabaseResponse;
  }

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
      const adminLoginUrl = new URL(isAuthenticated ? "/candidate/dashboard" : "/admin/login", request.url);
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
  if (PUBLIC_AUTH_PATHS.has(pathname) && isAuthenticated) {
    const requestedNext = request.nextUrl.searchParams.get("next");
    const safeTarget =
      requestedNext?.startsWith("/candidate/") && !/[\\\x00-\x1f]/.test(requestedNext) && new URL(requestedNext, request.url).pathname.startsWith("/candidate/")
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
