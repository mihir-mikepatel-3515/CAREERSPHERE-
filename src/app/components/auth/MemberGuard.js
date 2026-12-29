"use client";

import { Suspense, useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { useAuth } from "@/context/AuthContext";

import RoyalLoader from "../common/RoyalLoader";

function MemberGuardLoading(){
  return <RoyalLoader variant="fullscreen" label="Checking your CareerSphere session..."/>;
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
