"use client";

import { Suspense, useEffect } from "react";
import { usePathname } from "next/navigation";
import Navbar from "./Navbar";
import { scrollAndFocusTarget } from "@/lib/scrollToField";

function SiteChromeContent({ children }) {
  const pathname = usePathname();

  useEffect(() => {
    function handleHashOrFieldClick(event) {
      const anchor = event.target?.closest?.("a[href^='#']");
      if (!anchor) return;
      const hash = anchor.getAttribute("href");
      if (hash && hash.length > 1) {
        const target = document.querySelector(hash);
        if (target) {
          event.preventDefault();
          scrollAndFocusTarget(target, { block: "start", focusFirstInput: true });
        }
      }
    }
    document.addEventListener("click", handleHashOrFieldClick);
    return () => document.removeEventListener("click", handleHashOrFieldClick);
  }, []);

  const hideNavbar =
    pathname.startsWith("/candidate") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/portfolio/") ||
    pathname.startsWith("/resume/") ||
    pathname === "/signin" ||
    pathname === "/register" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password";

  return (
    <>
      {!hideNavbar && <Navbar />}
      {children}
    </>
  );
}

export default function SiteChrome({ children }) {
  return (
    <Suspense fallback={<>{children}</>}>
      <SiteChromeContent>{children}</SiteChromeContent>
    </Suspense>
  );
}
