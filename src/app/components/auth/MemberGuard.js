"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { useAuth } from "@/context/AuthContext";
import RoyalLoader from "../common/RoyalLoader";

function MemberGuardLoading({ stalled = false, loginHref = "/login" }) {
  if (stalled) {
    return (
      <div
        role="status"
        style={{
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          padding: 24,
          background: "var(--bg-app)",
          color: "var(--text-primary)",
        }}
      >
        <div
          style={{
            maxWidth: 420,
            width: "100%",
            padding: 24,
            borderRadius: 16,
            border: "1px solid var(--border-subtle)",
            background: "var(--bg-surface)",
            display: "grid",
            gap: 12,
            textAlign: "center",
          }}
        >
          <strong style={{ fontSize: 16 }}>Still checking your session</strong>
          <p style={{ margin: 0, fontSize: 13.5, color: "var(--text-secondary)" }}>
            Session verification is taking longer than expected. You can retry or sign in again.
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                padding: "9px 16px",
                borderRadius: 10,
                border: "1px solid var(--border-subtle)",
                background: "var(--bg-surface)",
                color: "var(--text-primary)",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Retry
            </button>
            <Link
              href={loginHref}
              style={{
                padding: "9px 16px",
                borderRadius: 10,
                background: "var(--accent-primary, #1d4ed8)",
                color: "#fff",
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              Go to Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <RoyalLoader variant="fullscreen" label="Checking your CareerSphere session..." />;
}

function MemberSessionWatcher({ onLoginHref }) {
  const router = useRouter();
  const pathname = usePathname() || "/candidate/dashboard";
  const searchParams = useSearchParams();
  const { ready, isAuthenticated } = useAuth();

  useEffect(() => {
    const query = searchParams?.toString();
    const fullTarget = query ? `${pathname}?${query}` : pathname;
    const targetHref = `/login?next=${encodeURIComponent(fullTarget)}`;
    onLoginHref?.(targetHref);

    if (!ready || isAuthenticated) return;
    router.replace(targetHref);
  }, [ready, isAuthenticated, pathname, searchParams, router, onLoginHref]);

  return null;
}

export default function MemberGuard({ children }) {
  const { ready, isAuthenticated } = useAuth();
  const [stalled, setStalled] = useState(false);
  const [loginHref, setLoginHref] = useState("/login");

  useEffect(() => {
    if (ready && isAuthenticated) {
      queueMicrotask(() => setStalled(false));
      return undefined;
    }
    const timer = setTimeout(() => setStalled(true), 6000);
    return () => clearTimeout(timer);
  }, [ready, isAuthenticated]);

  return (
    <>
      <Suspense fallback={null}>
        <MemberSessionWatcher onLoginHref={setLoginHref} />
      </Suspense>

      {!ready || !isAuthenticated ? (
        <MemberGuardLoading stalled={stalled} loginHref={loginHref} />
      ) : (
        children
      )}
    </>
  );
}
