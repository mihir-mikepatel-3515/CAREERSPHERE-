"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import ThemeToggle from "@/app/components/common/ThemeToggle";

const navigationGroups = [
  {
    label: "Resumes",
    items: [
      { label: "AI Resume Builder", description: "Create and tailor resume versions", href: "/candidate/resume" },
      { label: "Resume Templates", description: "Browse professional layouts", href: "/templates" },
      { label: "Resume Examples", description: "Explore examples by role", href: "/resume-examples" },
      { label: "ATS Resume Check", description: "Review structure and job keywords", href: "/candidate/ats" },
    ],
  },
  {
    label: "Cover Letters",
    items: [
      { label: "Cover Letter Studio", description: "Create a letter for your next role", href: "/candidate/cover-letters" },
      { label: "Cover Letter Examples", description: "See role-based examples", href: "/cover-letter-examples" },
    ],
  },
  {
    label: "Career Tools",
    items: [
      { label: "Portfolio Studio", description: "Share projects and career work", href: "/candidate/portfolio" },
      { label: "Interview Practice", description: "Prepare for role-focused interviews", href: "/candidate/interview" },
      { label: "Career Resources", description: "Guides for your next step", href: "/resources" },
    ],
  },
];

export default function Navbar() {
  const pathname = usePathname() || "/";
  const { currentUser: member, logoutUser } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState("");
  const menuRef = useRef(null);

  useEffect(() => {
    function closeOnOutsideClick(event) {
      if (!menuRef.current?.contains(event.target)) setOpenGroup("");
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") setOpenGroup("");
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  function isActive(href) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <header className="navbar">
      <Link href="/" className="navbar-logo" aria-label="CareerSphere Home">
        <span className="brand-mark">C</span>
        <span>
          Career<span className="brand-highlight">Sphere</span>
        </span>
      </Link>

      <button
        type="button"
        className="navbar-mobile-toggle"
        onClick={() => setMobileOpen((prev) => !prev)}
        aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={mobileOpen}
      >
        {mobileOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      <div className={`navbar-right ${mobileOpen ? "is-mobile-open" : ""}`}>
        <nav className="navbar-links" aria-label="Main navigation" ref={menuRef}>
          {navigationGroups.map((group) => {
            const isOpen = openGroup === group.label;
            const active = group.items.some((item) => isActive(item.href));
            return (
              <div className={`navbar-menu-group ${isOpen ? "is-open" : ""}`} key={group.label}>
                <button
                  type="button"
                  className={`navbar-menu-trigger ${active ? "is-active" : ""}`}
                  aria-expanded={isOpen}
                  onClick={() => setOpenGroup(isOpen ? "" : group.label)}
                >
                  {group.label}<ChevronDown size={14} aria-hidden="true" />
                </button>
                <div className="navbar-mega-menu" hidden={!isOpen}>
                  {group.items.map((item) => (
                    <Link
                      href={item.href}
                      key={item.href}
                      className={isActive(item.href) ? "is-active" : undefined}
                      onClick={() => { setOpenGroup(""); setMobileOpen(false); }}
                    >
                      <strong>{item.label}</strong>
                      <span>{item.description}</span>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
          <Link href="/jobs" className={isActive("/jobs") ? "is-active" : undefined} onClick={() => setMobileOpen(false)}>Find Jobs</Link>
        </nav>

        <div className="navbar-actions">
          <ThemeToggle />
          {member ? (
            <>
              <details style={{position:"relative"}}>
                <summary style={{cursor:"pointer"}}>Account</summary>
                <div style={{position:"absolute",right:0,display:"grid",gap:12,padding:16,minWidth:180,background:"var(--bg-surface)",border:"1px solid var(--border-subtle)",borderRadius:12,zIndex:50}}>
                  {member.role === "admin" && <Link href="/admin/dashboard">Admin dashboard</Link>}
                  <Link href="/candidate/dashboard">Dashboard</Link>
                  <Link href="/candidate/settings">Settings</Link>
                  <button onClick={async () => { await logoutUser(); window.location.replace("/login"); }}>Sign out</button>
                </div>
              </details>
              <Link
                href="/candidate/profile"
                className="navbar-member-chip"
                onClick={() => setMobileOpen(false)}
                aria-label={`Signed in as ${member.name || member.email}. Open profile`}
              >
                <span className="navbar-member-avatar" aria-hidden="true">
                  {(member.name || member.email || "C").trim().charAt(0).toUpperCase()}
                </span>
                <span className="navbar-member-copy">
                  <strong>{member.name || "Signed in"}</strong>
                  <small>{member.email}</small>
                </span>
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="login-link"
                onClick={() => setMobileOpen(false)}
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="register-btn"
                onClick={() => setMobileOpen(false)}
              >
                Create Account
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
