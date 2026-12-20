"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import CandidateIdentity from "./CandidateIdentity";
import GlobalSearch from "./GlobalSearch";
import { getProfileData } from "@/lib/profileManager";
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
  const [personal, setPersonal] = useState(null);
  const accountRef = useRef(null);
  const [accountOpen, setAccountOpen] = useState(false);
  useEffect(() => {
    if (!member?.id) return;
    let active = true;
    function refresh() {
      if (active) setPersonal({ id: member.id, info: getProfileData().personalInfo });
    }
    queueMicrotask(refresh);
    const events = ["storage", "focus", "careersphere-profile-updated"];
    events.forEach(event => window.addEventListener(event, refresh));
    return () => {
      active = false;
      events.forEach(event => window.removeEventListener(event, refresh));
    };
  }, [member?.id, pathname]);
  const info = personal?.id === member?.id ? personal?.info : null;
  const menuRef = useRef(null);

  useEffect(() => {
    function closeOnOutsideClick(event) {
      if (!accountRef.current?.contains(event.target)) setAccountOpen(false);
      if (!menuRef.current?.contains(event.target)) setOpenGroup("");
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") { setOpenGroup(""); setAccountOpen(false); }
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
      <Link href="/" className="navbar-logo" title="CareerSphere Home">
        <span className="brand-mark" aria-hidden="true">C</span>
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
          {!member && (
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
      <GlobalSearch compact />
      {member && (
        <div className="cs-profile-menu-wrap public-account" ref={accountRef}>
          <CandidateIdentity name={info?.fullName || member.name || "Candidate"}
            photo={info?.profilePhoto} role={member.role === "admin" ? "Admin" : "Candidate"}
            open={accountOpen} onToggle={() => { setAccountOpen(v => !v); setMobileOpen(false); }}
            onClose={() => { setAccountOpen(false); setMobileOpen(false); }} />
          {accountOpen && (
            <div id="cs-profile-dropdown" className="cs-profile-dropdown" onClick={() => setAccountOpen(false)}>
              <div className="cs-dropdown-member">{member.email}</div>
              {member.role === "admin" && <Link href="/admin/dashboard">Admin dashboard</Link>}
              <Link href="/candidate/dashboard">Dashboard</Link>
              <Link href="/candidate/profile">Master Profile</Link>
              <Link href="/candidate/settings">Account Settings</Link>
              <button type="button" onClick={async () => { await logoutUser(); window.location.replace("/login"); }}>Sign Out</button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
