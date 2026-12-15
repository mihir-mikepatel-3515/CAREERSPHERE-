"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { getCurrentMember } from "@/lib/memberAuth";

function MemberGuardLoading() {
  return (
    <div
      style={{
        minHeight: "60vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "column",
        gap: "12px",
        color: "#627D98",
      }}
    >
      <div
        style={{
          width: "34px",
          height: "34px",
          border: "3px solid #D9E2EC",
          borderTopColor: "#2563EB",
          borderRadius: "50%",
          animation: "careersphere-spin 0.8s linear infinite",
        }}
      />

      <p>Checking your membership...</p>

      <style jsx>{`
        @keyframes careersphere-spin {
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </div>
  );
}

function MemberSessionWatcher({ onStatusChange }) {
  const pathname = usePathname() || "/candidate/profile";

  useEffect(() => {
    let cancelled = false;

    if (pathname === "/candidate/jobs") {
      onStatusChange({ checking: false, authorized: true, pathname });
      return () => {
        cancelled = true;
      };
    }

    queueMicrotask(() => {
      if (cancelled) return;
      const currentMember = getCurrentMember();
      onStatusChange({ checking: false, authorized: Boolean(currentMember), pathname });
    });

    return () => {
      cancelled = true;
    };
  }, [pathname, onStatusChange]);

  return null;
}

function MemberGuardContent({ children }) {
  const pathname = usePathname() || "/candidate/profile";
  const [status, setStatus] = useState({
    checking: true,
    authorized: false,
    pathname: null,
  });

  const target = encodeURIComponent(pathname);

  return (
    <>
      <MemberSessionWatcher onStatusChange={setStatus} />

      {status.authorized && status.pathname === pathname
        ? children
        : status.checking || status.pathname !== pathname
          ? <MemberGuardLoading />
          : (
            <main style={{ minHeight: "60vh", display: "grid", placeItems: "center", padding: "32px 16px", background: "#f5f8fc" }}>
              <section style={{ maxWidth: 440, padding: 28, border: "1px solid #d9e2ec", borderRadius: 16, background: "#fff", textAlign: "center", boxShadow: "0 12px 32px #102a4310" }}>
                <h1 style={{ margin: "0 0 8px", color: "#102a43", fontSize: 22 }}>Sign in to continue</h1>
                <p style={{ margin: "0 0 20px", color: "#627d98", fontSize: 14, lineHeight: 1.6 }}>This area is for CareerSphere members. Sign in to open your dashboard and saved work.</p>
                <div style={{ display: "flex", justifyContent: "center", gap: 10, flexWrap: "wrap" }}>
                  <Link href={`/signin?next=${target}`} style={{ padding: "10px 16px", borderRadius: 9, color: "#fff", background: "#2563eb", fontSize: 14, fontWeight: 700, textDecoration: "none" }}>Sign in</Link>
                  <Link href={`/register?next=${target}`} style={{ padding: "10px 16px", borderRadius: 9, color: "#1d4ed8", background: "#eff6ff", fontSize: 14, fontWeight: 700, textDecoration: "none" }}>Create account</Link>
                </div>
              </section>
            </main>
          )}
    </>
  );
}

export default function MemberGuard({ children }) {
  return (
    <Suspense fallback={<MemberGuardLoading />}>
      <MemberGuardContent>{children}</MemberGuardContent>
    </Suspense>
  );
}
