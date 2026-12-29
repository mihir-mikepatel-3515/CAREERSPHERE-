"use client";

import { Suspense, useEffect } from "react";
import { usePathname } from "next/navigation";
import { SiteNotice } from "@/context/Website";
import Navbar from "./Navbar";
import Footer from "./Footer";
import ThemeToggle from "@/app/components/common/ThemeToggle";
import { scrollAndFocusTarget } from "@/lib/scrollToField";
import GenerationStatus from "../ai/GenerationStatus";
import CookieConsent from "./CookieConsent";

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
    pathname.startsWith("/p/") ||
    pathname.startsWith("/portfolio/") ||
    pathname.startsWith("/resume/") ||
    pathname === "/document-print" ||
    pathname === "/login" ||
    pathname === "/signin" ||
    pathname === "/register" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password";

  const isBareAuthOrPublicRoute =
    pathname === "/document-print" ||
    pathname === "/login" ||
    pathname === "/signin" ||
    pathname === "/register" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password" ||
    pathname === "/verify-email" ||
    pathname === "/admin/login" ||
    pathname.startsWith("/p/") ||
    pathname.startsWith("/portfolio/") ||
    pathname.startsWith("/resume/");

  const hasPageFooter =
    pathname === "/" ||
    pathname === "/about" ||
    pathname === "/contact" ||
    pathname === "/privacy" ||
    pathname === "/terms" ||
    pathname === "/faq" ||
    pathname === "/help" ||
    pathname === "/resources" ||
    pathname === "/templates" ||
    pathname === "/jobs" ||
    pathname === "/cover-letter-examples" ||
    pathname === "/resume-examples" ||
    pathname.startsWith("/templates/") ||
    pathname.startsWith("/jobs/") ||
    pathname.startsWith("/resume-examples/") ||
    pathname.startsWith("/p/") ||
    pathname.startsWith("/portfolio/") ||
    pathname.startsWith("/resume/");

  const showGlobalFooter =
    pathname !== "/document-print" &&
    !pathname.startsWith("/candidate") &&
    !pathname.startsWith("/admin") &&
    !hasPageFooter;

  return (
    <>
      {!hideNavbar && <><Navbar /><SiteNotice /></>}
      {isBareAuthOrPublicRoute && <ThemeToggle className="cs-global-theme-toggle" />}
      {children}
      {showGlobalFooter && <Footer />}
      {pathname!=="/document-print"&&<><GenerationStatus /><CookieConsent /></>}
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
