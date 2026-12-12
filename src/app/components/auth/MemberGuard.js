"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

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

function MemberGuardContent({ children }) {
  const router = useRouter();
  const pathname = usePathname() || "/candidate/profile";

  const [checking, setChecking] = useState(true);
  const [member, setMember] = useState(null);

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) return;

      const currentMember = getCurrentMember();

      if (!currentMember) {
        const redirectPath = encodeURIComponent(pathname);

        router.replace(`/register?next=${redirectPath}`);
        return;
      }

      setMember(currentMember);
      setChecking(false);
    });

    return () => {
      cancelled = true;
    };
  }, [pathname, router]);

  if (checking || !member) {
    return (
      <>
        <MemberGuardLoading />
        <div hidden aria-hidden="true" style={{ display: "none" }}>
          {children}
        </div>
      </>
    );
  }

  return children;
}

export default function MemberGuard({ children }) {
  return (
    <Suspense fallback={<MemberGuardLoading />}>
      <MemberGuardContent>{children}</MemberGuardContent>
    </Suspense>
  );
}
