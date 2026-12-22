"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import CandidateIdentity from "./CandidateIdentity";
import { getProfileData } from "@/lib/profileManager";
import ThemeToggle from "@/app/components/common/ThemeToggle";

const navLinks = [
  { label: "Home", href: "/" },
  { label: "Resume Builder", href: "/candidate/resume" },
  { label: "CV Builder", href: "/candidate/cv" },
  { label: "Jobs", href: "/jobs" },
];

export default function Navbar() {
  const pathname = usePathname() || "/";
  const { currentUser: member, logoutUser } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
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

  useEffect(() => {
    function closeOnOutsideClick(event) {
      if (!accountRef.current?.contains(event.target)) setAccountOpen(false);
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") { setAccountOpen(false); setMobileOpen(false); }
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
        <nav className="navbar-links" aria-label="Main navigation">
          {member && member.role !== "admin" && <Link href="/candidate/dashboard" onClick={() => setMobileOpen(false)}>User Dashboard</Link>}
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={isActive(item.href) ? "is-active" : undefined}
              onClick={() => setMobileOpen(false)}
            >
              {item.label}
            </Link>
          ))}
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
                Get Started
              </Link>
            </>
          )}
        </div>
      </div>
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
              <Link href="/candidate/profile">My profile</Link>
              <Link href="/candidate/settings">Account Settings</Link>
              <button type="button" onClick={async () => { await logoutUser(); window.location.replace("/login"); }}>Sign Out</button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
