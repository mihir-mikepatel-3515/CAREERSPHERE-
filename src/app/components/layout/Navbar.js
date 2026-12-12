"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getCurrentMember } from "@/lib/memberAuth";

const navigationLinks = [
  { label: "Home", href: "/" },
  { label: "Find Jobs", href: "/jobs" },
  { label: "AI Resume", href: "/candidate/resume" },
  { label: "Portfolio", href: "/candidate/portfolio" },
  { label: "About", href: "/about" },
];

export default function Navbar() {
  const pathname = usePathname() || "/";
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    function syncMember() {
      setSignedIn(Boolean(getCurrentMember()));
    }

    syncMember();
    window.addEventListener("storage", syncMember);
    window.addEventListener("focus", syncMember);

    return () => {
      window.removeEventListener("storage", syncMember);
      window.removeEventListener("focus", syncMember);
    };
  }, [pathname]);

  function isActive(href) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <header className="navbar">
      <Link href="/" className="navbar-logo" aria-label="CareerSphere Home">
        <span className="brand-mark">C</span>
        <span>Career<span className="brand-highlight">Sphere</span></span>
      </Link>

      <nav className="navbar-links" aria-label="Main navigation">
        {navigationLinks.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              href={item.href}
              key={item.href}
              className={active ? "is-active" : undefined}
              aria-current={active ? "page" : undefined}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="navbar-actions">
        {signedIn ? (
          <>
            <Link href="/candidate/profile" className="login-link">
              My Profile
            </Link>
            <Link href="/candidate/dashboard" className="register-btn">
              Workspace
            </Link>
          </>
        ) : (
          <>
            <Link href="/signin" className="login-link">
              Sign In
            </Link>
            <Link href="/register" className="register-btn">
              Get Started
            </Link>
          </>
        )}
      </div>
    </header>
  );
}
