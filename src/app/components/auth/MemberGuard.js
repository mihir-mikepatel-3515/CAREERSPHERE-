
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { getCurrentMember } from "@/lib/memberAuth";

export default function MemberGuard({ children }) {
  const router = useRouter();
  const pathname = typeof window !== "undefined" ? window.location.pathname : "/candidate/profile";

  const [checking, setChecking] = useState(true);
  const [member, setMember] = useState(null);

  useEffect(() => {
    const currentMember = getCurrentMember();

    if (!currentMember) {
      const redirectPath = encodeURIComponent(pathname || "/candidate/profile");

      router.replace(`/register?next=${redirectPath}`);
      return;
    }

    setMember(currentMember);
    setChecking(false);
  }, [router]);

  if (checking || !member) {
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

  return children;
}
