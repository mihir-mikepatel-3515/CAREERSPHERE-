"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
import Navbar from "./Navbar";

function SiteChromeContent({ children }) {
  const pathname = usePathname();

  const hideNavbar =
    pathname.startsWith("/candidate") ||
    pathname.startsWith("/admin");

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
