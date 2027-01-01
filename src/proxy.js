import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "@/lib/supabase/config.mjs";
import { hasSupabaseAuthCookie, refreshSupabaseSession } from "@/lib/supabase/proxy";
import { resolveSupabaseRole } from "@/lib/supabase/userMapper";
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from "@/lib/server/adminSession";

const PUBLIC_JOB_DETAIL = /^\/jobs\/([^/]+)\/?$/;
const JOB_UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

async function missingPublicListing(jobId) {
  if (jobId.startsWith("LIVE-")) return false;
  if (!JOB_UUID.test(jobId)) return true;
  const config = getSupabasePublicConfig();
  if (!config) return false;
  try {
    const supabase = createClient(config.url, config.key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await supabase.from("jobs").select("id").eq("id", jobId).limit(1)
      .abortSignal(AbortSignal.timeout(2500));
    // A backend timeout is not proof that the job is missing.
    return !error && Array.isArray(data) && data.length === 0;
  } catch {
    return false;
  }
}

const PUBLIC_AUTH_PATHS = new Set(["/login", "/signin", "/register", "/signup"]);

function copySupabaseCookies(sourceResponse, targetResponse) {
  targetResponse.headers.set("Cache-Control", "private, no-store");
  sourceResponse.cookies.getAll().forEach((cookie) => {
    targetResponse.cookies.set(cookie);
  });
  return targetResponse;
}

export async function proxy(request) {
  const { pathname, search } = request.nextUrl;
  if (pathname === "/api/job-board" || pathname === "/api/job-board/") {
    // The handler already verifies the candidate session and can write refreshed cookies.
    return NextResponse.next({ headers: { "Cache-Control": "private, no-store" } });
  }
  const publicJob = pathname.match(PUBLIC_JOB_DETAIL);
  if (publicJob && ["GET", "HEAD"].includes(request.method) && await missingPublicListing(publicJob[1])) {
    return NextResponse.rewrite(new URL("/404", request.url), {
      status: 404,
      headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
    });
  }

  // Admin portal & admin APIs use ONLY the isolated HMAC-signed cs_admin_session cookie
  const adminToken = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  const adminSession = adminToken ? await verifyAdminSessionToken(adminToken) : null;
  const isAdminAuthenticated = Boolean(adminSession?.sub && adminSession?.role === "admin");

  if (pathname.startsWith("/api/admin/")) {
    if (!isAdminAuthenticated) {
      return NextResponse.json(
        { success: false, message: "Administrator sign-in required." },
        { status: 401, headers: { "Cache-Control": "private, no-store" } }
      );
    }
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-cs-admin-id", String(adminSession.sub));
    const res = NextResponse.next({ request: { headers: requestHeaders } });
    res.headers.set("Cache-Control", "private, no-store");
    return res;
  }

  if (pathname.startsWith("/admin")) {
    if (pathname === "/admin/login") {
      if (isAdminAuthenticated) {
        return NextResponse.redirect(new URL("/admin/dashboard", request.url));
      }
      return NextResponse.next();
    }
    if (!isAdminAuthenticated) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-cs-admin-id", String(adminSession.sub));
    requestHeaders.set("x-cs-admin-role", "admin");
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // Normal member routes use ONLY the Supabase SSR session (never cs_admin_session).
  // Guests without an sb-*-auth-token cookie skip remote Supabase calls completely.
  const hasAuthCookie = hasSupabaseAuthCookie(request);
  const { supabaseResponse, user: supabaseUser } = hasAuthCookie
    ? await refreshSupabaseSession(request)
    : { supabaseResponse: NextResponse.next({ request }), user: null };
  const activeRole = supabaseUser ? resolveSupabaseRole(supabaseUser) : "";
  const activeUserId = supabaseUser && activeRole !== "admin" ? supabaseUser.id : "";
  const isMemberAuthenticated = Boolean(activeUserId);

  if (pathname.startsWith("/api/")) {
    supabaseResponse.headers.set("Cache-Control", "private, no-store");
    return supabaseResponse;
  }

  // 1. Protect Candidate Workspace (normal member session)
  if (pathname.startsWith("/candidate")) {
    if (!isMemberAuthenticated) {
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

  // 2. Redirect already-authenticated members away from /login, /signin, /register
  if (PUBLIC_AUTH_PATHS.has(pathname) && isMemberAuthenticated) {
    const requestedNext = request.nextUrl.searchParams.get("next");
    const safeTarget =
      requestedNext?.startsWith("/candidate/") &&
      !/[\\\x00-\x1f]/.test(requestedNext) &&
      new URL(requestedNext, request.url).pathname.startsWith("/candidate/")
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
    "/((?!_next/static|_next/image|favicon.ico|robots\\.txt|sitemap\\.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|woff|woff2|ttf|eot)$).*)",
  ],
};
