"use client";

import { Suspense, useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { useAuth } from "@/context/AuthContext";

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
        color: "var(--text-secondary)",
      }}
    >
      <div
        style={{
          width: "34px",
          height: "34px",
          border: "3px solid var(--border-subtle)",
          borderTopColor: "var(--accent-primary)",
          borderRadius: "50%",
          animation: "careersphere-spin 0.8s linear infinite",
        }}
      />

      <p role="status">Checking your CareerSphere session...</p>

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

function MemberSessionWatcher() {
  const router = useRouter();
  const pathname = usePathname() || "/candidate/dashboard";
  const searchParams = useSearchParams();
  const { ready, isAuthenticated } = useAuth();

  useEffect(() => {
    if (!ready || isAuthenticated) return;

    const query = searchParams?.toString();
    const fullTarget = query ? `${pathname}?${query}` : pathname;
    const redirectPath = encodeURIComponent(fullTarget);
    router.replace(`/login?next=${redirectPath}`);
  }, [ready, isAuthenticated, pathname, searchParams, router]);

  return null;
}

export default function MemberGuard({ children }) {
  const { ready, isAuthenticated } = useAuth();

  return (
    <>
      <Suspense fallback={null}>
        <MemberSessionWatcher />
      </Suspense>

      {!ready || !isAuthenticated ? <MemberGuardLoading /> : children}
    </>
  );
}
