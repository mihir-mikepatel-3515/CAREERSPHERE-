"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  BriefcaseBusiness,
  Users,
  FolderOpen,
  FilePenLine,
  Settings,
  LogOut,
  ArrowLeft,
  Menu,
  X,
  ChevronDown,
  RefreshCw,
  Flag,
} from "lucide-react";
import { Suspense, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import ThemeToggle from "@/app/components/common/ThemeToggle";

const links = [
  { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Website content", href: "/admin/content", icon: FilePenLine },
  { label: "Operations", href: "/admin/operations", icon: RefreshCw },
  { label: "Manage Jobs", href: "/admin/jobs", icon: BriefcaseBusiness },
  { label: "Reported Jobs", href: "/admin/jobs/reports", icon: Flag },
  { label: "Job Sync", href: "/admin/jobs/sync", icon: RefreshCw },
  { label: "Users", href: "/admin/users", icon: Users },
  { label: "Categories", href: "/admin/categories", icon: FolderOpen },
  { label: "Settings", href: "/admin/settings", icon: Settings },
];

function AdminShellContent({ children, initialSession }) {
  const pathname = usePathname() || "/admin/dashboard";
  const router = useRouter();
  const isLoginPage = pathname === "/admin/login";

  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [session, setSession] = useState(initialSession);
  const [checked, setChecked] = useState(Boolean(initialSession));
  const accountMenuRef = useRef(null);
  const menuToggle = useRef(null);
  const navigation = useRef(null);
  const current = links.filter(({href}) => pathname === href || pathname.startsWith(href + "/"))
    .sort((a,b) => b.href.length - a.href.length)[0];

  useEffect(() => {
    if (!mobileOpen) return;
    const desktop = window.matchMedia("(min-width: 801px)");
    const close = () => setMobileOpen(false);
    const escape = event => {
      if (event.key === "Escape") {
        close();
        menuToggle.current?.focus();
      }
    };
    navigation.current?.querySelector("a[aria-current], a")?.focus();
    desktop.addEventListener("change", close);
    document.addEventListener("keydown", escape);
    return () => {
      desktop.removeEventListener("change", close);
      document.removeEventListener("keydown", escape);
    };
  }, [mobileOpen]);

  useEffect(() => {
    if (isLoginPage) {
      queueMicrotask(() => setChecked(true));
      return;
    }

    let cancelled = false;

    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        const user = data?.user;
        if (!user || user.role !== "admin") {
          setSession(null);
          router.replace("/admin/login");
          return;
        }
        setSession({ email: user.email, role: "Administrator", id: user.id });
        setChecked(true);
      })
      .catch(() => {
        if (cancelled) return;
        setSession(null);
        router.replace("/admin/login");
      });

    return () => {
      cancelled = true;
    };
  }, [isLoginPage, pathname, router]);

  useEffect(() => {
    function checkRestoredPage(event) {
      if (event.persisted) window.location.reload();
    }
    function hidePage() {
      document.querySelector(".cs-admin-layout")?.setAttribute("hidden", "");
    }
    window.addEventListener("pagehide", hidePage);
    window.addEventListener("pageshow", checkRestoredPage);
    return () => {
      window.removeEventListener("pagehide", hidePage);
      window.removeEventListener("pageshow", checkRestoredPage);
    };
  }, []);

  async function handleLogout() {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore client signOut errors
    }
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    setAccountOpen(false);
    setSession(null);
    window.location.replace("/admin/login");
  }

  useEffect(() => {
    if (!accountOpen) return undefined;

    function handlePointerDown(event) {
      if (!accountMenuRef.current?.contains(event.target)) {
        setAccountOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") setAccountOpen(false);
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [accountOpen]);

  useEffect(() => {
    queueMicrotask(() => { setAccountOpen(false); setMobileOpen(false); });
  }, [pathname]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (!checked || !session) {
    return (
      <div style={{ padding: "48px 24px", textAlign: "center", color: "var(--text-secondary)" }}>
        Verifying admin session...
      </div>
    );
  }

  return (
      <div className="cs-admin-layout">
      <button
        type="button"
        className="cs-admin-mobile-toggle"
        onClick={() => setMobileOpen(!mobileOpen)}
        ref={menuToggle}
        aria-label="Toggle admin menu"
        aria-expanded={mobileOpen}
        aria-controls="admin-navigation"
      >
        {mobileOpen ? <X /> : <Menu />}
      </button>

      <aside ref={navigation} id="admin-navigation" className={`cs-admin-sidebar ${mobileOpen ? "open" : ""}`}>
        <div className="cs-admin-brand">
          <span className="cs-admin-brand-icon">C</span>
          <span>CareerSphere</span>
        </div>

        <p className="cs-admin-label">ADMINISTRATION</p>

        <nav aria-label="Administration" className="cs-admin-nav">
          {links.map(({ label, href, icon: Icon }) => {
            const active = current?.href === href;

            return (
              <Link
                key={href}
                aria-current={active ? "page" : undefined}
                href={href}
                className={`cs-admin-link ${active ? "active" : ""}`}
                onClick={() => setMobileOpen(false)}
              >
                <Icon size={19} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="cs-admin-sidebar-bottom">
          <Link href="/candidate/dashboard" className="cs-admin-link">My workspace</Link>
          <Link href="/" className="cs-admin-link">
            <ArrowLeft size={19} />
          <span>Continue to main website</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="cs-admin-link cs-admin-logout-btn"
          >
            <LogOut size={19} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <button
          type="button"
          className="cs-admin-overlay"
          onClick={() => setMobileOpen(false)}
          aria-label="Close menu"
        />
      )}

      <div className="cs-admin-main" inert={mobileOpen}>
        <header className="cs-admin-topbar">
          <div>
            <span className="cs-admin-topbar-label">CareerSphere / Admin</span>
            <h2>{current?.label || "Administration Panel"}</h2>
          </div>
          <div className="cs-admin-user">
            <ThemeToggle />
            <div className="cs-admin-account-menu" ref={accountMenuRef}>
              <button
                type="button"
                className="cs-admin-account-trigger"
                onClick={() => setAccountOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={accountOpen}
                aria-controls="cs-admin-account-dropdown"
                title="Open administrator account menu"
              >
                <span className="cs-admin-avatar">
                  {(session?.email || "Admin").charAt(0).toUpperCase()}
                </span>
                <span className="cs-admin-account-email">{session?.email || "Admin"}</span>
                <ChevronDown size={16} aria-hidden="true" />
              </button>
              {accountOpen && (
                <div
                  id="cs-admin-account-dropdown"
                  className="cs-admin-account-dropdown"
                  role="menu"
                >
                  <div className="cs-admin-account-identity" role="presentation">
                    <strong>{session?.email || "Admin"}</strong>
                    <span>Administrator</span>
                  </div>
                  <button type="button" role="menuitem" onClick={handleLogout}>
                    <LogOut size={16} />
                    Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="cs-admin-content">{children}</main>
      </div>

      <style jsx global>{`
        .cs-admin-layout {
          height: 100dvh;
          min-height: 0;
          overflow: hidden;
          background: var(--bg-app);
          color: var(--text-primary);
          display: flex;
        }
        .cs-admin-sidebar {
          position: fixed;
          inset: 0 auto 0 0;
          z-index: 100;
          width: 255px;
          background: var(--bg-surface);
          color: var(--text-primary);
          border-right: 1px solid var(--border-subtle);
          padding: 26px 17px;
          display: flex;
          flex-direction: column;
          flex-shrink: 0;
          height: 100dvh;
          min-height: 0;
          overflow: hidden;
        }
        .cs-admin-brand {
          display: flex;
          align-items: center;
          gap: 11px;
          font-size: 20px;
          font-weight: 800;
          padding: 0 10px 35px;
        }
        .cs-admin-brand-icon {
          width: 36px;
          height: 36px;
          display: grid;
          place-items: center;
          background: var(--bg-surface-muted); color: var(--accent-primary);
          border-radius: 10px;
        }
        .cs-admin-label {
          color: var(--text-secondary);
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 1.5px;
          padding: 0 12px;
          margin-bottom: 13px;
        }
        .cs-admin-nav {
          display: grid;
          align-content: start;
          gap: 7px;
          min-height: 0;
          flex: 1 1 auto;
          overflow-y: auto;
          overscroll-behavior: contain;
        }
        .cs-admin-link {
          display: flex;
          align-items: center;
          gap: 13px;
          color: var(--text-secondary);
          text-decoration: none;
          padding: 12px;
          border-radius: 9px;
          font-size: 14px;
          transition: .2s;
        }
        .cs-admin-logout-btn {
          width: 100%;
          border: 0;
          background: transparent;
          font-family: inherit;
          text-align: left;
          cursor: pointer;
        }
        .cs-admin-link:hover,
        .cs-admin-link.active {
          color: var(--text-primary);
          background: color-mix(in srgb, var(--accent-primary) 12%, var(--bg-surface));
        }
        .cs-admin-link.active { box-shadow: inset 3px 0 var(--accent-primary); font-weight: 700; }
        .cs-admin-layout :focus-visible { outline: 2px solid var(--accent-primary); outline-offset: 2px; }
        @media (prefers-reduced-motion: no-preference) {
          .cs-admin-content > div { animation: adminReveal .18s ease-out; }
          @keyframes adminReveal { from {opacity:.5; transform:translateY(3px)} to {opacity:1; transform:none} }
        }
        .cs-admin-sidebar-bottom {
          margin-top: auto;
          padding-top: 30px;
          border-top: 1px solid var(--border-subtle);
          display: grid;
          gap: 8px;
        }
        .cs-admin-main {
          display: flex;
          min-width: 0;
          min-height: 0;
          flex: 1;
          flex-direction: column;
          margin-left: 255px;
          overflow: hidden;
        }
        .cs-admin-topbar {
          min-height: 82px;
          flex: 0 0 auto;
          position: sticky;
          top: 0;
          z-index: 40;
          padding: 15px 30px;
          background: var(--bg-surface);
          border-bottom: 1px solid var(--border-subtle);
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .cs-admin-topbar-label {
          font-size: 11px;
          color: var(--text-secondary);
        }
        .cs-admin-topbar h2 {
          margin: 5px 0 0;
          font-size: 19px;
          color: var(--text-primary);
        }
        .cs-admin-user {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 13px;
          font-weight: 600;
        }
        .cs-admin-account-menu { position: relative; }
        .cs-admin-account-trigger {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 2px 4px;
          border: 0;
          border-radius: 10px;
          background: transparent;
          color: var(--text-primary);
          font: inherit;
          cursor: pointer;
        }
        .cs-admin-account-trigger:hover,
        .cs-admin-account-trigger[aria-expanded="true"] {
          background: var(--bg-hover);
        }
        .cs-admin-account-trigger:focus-visible,
        .cs-admin-account-dropdown button:focus-visible {
          outline: 2px solid var(--accent-primary);
          outline-offset: 2px;
        }
        .cs-admin-account-email {
          max-width: 260px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .cs-admin-account-dropdown {
          position: absolute;
          top: calc(100% + 10px);
          right: 0;
          z-index: 60;
          width: min(260px, calc(100vw - 24px));
          padding: 8px;
          border: 1px solid var(--border-subtle);
          border-radius: 12px;
          background: var(--bg-surface);
          box-shadow: var(--shadow-card);
        }
        .cs-admin-account-identity {
          display: grid;
          gap: 3px;
          padding: 9px 10px 11px;
          border-bottom: 1px solid var(--border-subtle);
        }
        .cs-admin-account-identity strong {
          overflow: hidden;
          color: var(--text-primary);
          font-size: 12px;
          text-overflow: ellipsis;
        }
        .cs-admin-account-identity span {
          color: var(--text-secondary);
          font-size: 11px;
        }
        .cs-admin-account-dropdown button {
          display: flex;
          width: 100%;
          align-items: center;
          gap: 9px;
          margin-top: 5px;
          padding: 9px 10px;
          border: 0;
          border-radius: 8px;
          background: transparent;
          color: var(--danger);
          font: inherit;
          font-size: 12px;
          font-weight: 700;
          text-align: left;
          cursor: pointer;
        }
        .cs-admin-account-dropdown button:hover {
          background: var(--bg-hover);
        }
        .cs-admin-avatar {
          width: 36px;
          height: 36px;
          display: grid;
          place-items: center;
          background: #dbeafe;
          color: #1d4ed8;
          border-radius: 50%;
        }
        .cs-admin-content {
          min-height: 0;
          flex: 1 1 auto;
          padding: 30px;
          overflow-y: auto;
          overscroll-behavior: contain;
        }
        .cs-admin-mobile-toggle { display: none; }
        .cs-admin-overlay { display: none; }

        .cs-admin-page-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
          margin-bottom: 22px;
        }
        .cs-admin-page-head h1 {
          margin: 0;
          font-size: 24px;
          color: #0f172a;
        }
        .cs-admin-page-head p {
          margin: 4px 0 0;
          font-size: 13px;
          color: #64748b;
        }
        .cs-admin-stats {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 16px;
          margin-bottom: 24px;
        }
        .cs-admin-stat-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 14px;
          padding: 18px 20px;
        }
        .cs-admin-stat-card span {
          display: block;
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: #64748b;
        }
        .cs-admin-stat-card strong {
          display: block;
          margin-top: 8px;
          font-size: 28px;
          color: #0f172a;
        }
        .cs-admin-stat-card small {
          display: block;
          margin-top: 6px;
          font-size: 12px;
          color: #059669;
        }
        .cs-admin-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 14px;
          padding: 20px;
          margin-bottom: 20px;
        }
        .cs-admin-table-wrap {
          overflow-x: auto;
        }
        .cs-admin-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 13px;
        }
        .cs-admin-table th,
        .cs-admin-table td {
          padding: 12px 14px;
          border-bottom: 1px solid #e2e8f0;
          text-align: left;
        }
        .cs-admin-table th {
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: #64748b;
          background: #f8fafc;
        }
        .cs-admin-btn,
        .cs-admin-btn-secondary,
        .cs-admin-btn-danger {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          min-height: 36px;
          padding: 7px 14px;
          border-radius: 8px;
          font-size: 13px;
          font-weight: 600;
          text-decoration: none;
          cursor: pointer;
          border: 1px solid transparent;
        }
        .cs-admin-btn {
          background: #2563eb;
          color: #ffffff;
        }
        .cs-admin-btn:hover { background: #1d4ed8; }
        .cs-admin-btn-secondary {
          background: #ffffff;
          color: #334155;
          border-color: #cbd5e1;
        }
        .cs-admin-btn-secondary:hover { background: #f8fafc; }
        .cs-admin-btn-danger {
          background: #fef2f2;
          color: #b91c1c;
          border-color: #fecaca;
        }
        .cs-admin-btn-danger:hover { background: #fee2e2; }
        .cs-admin-form {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 16px;
        }
        .cs-admin-field {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .cs-admin-field.is-full {
          grid-column: 1 / -1;
        }
        .cs-admin-field label {
          font-size: 12px;
          font-weight: 700;
          color: #334155;
        }
        .cs-admin-field input,
        .cs-admin-field select,
        .cs-admin-field textarea {
          width: 100%;
          padding: 10px 12px;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          font-family: inherit;
          font-size: 13px;
          background: #ffffff;
          color: #0f172a;
        }
        .cs-admin-badge {
          display: inline-block;
          padding: 3px 9px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 700;
          background: #eff6ff;
          color: #1d4ed8;
        }
        .cs-admin-badge.is-green {
          background: #ecfdf5;
          color: #047857;
        }
        .cs-admin-actions {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }

        @media(max-width: 960px) {
          .cs-admin-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .cs-admin-form { grid-template-columns: 1fr; }
        }
        @media(max-width: 800px) {
          .cs-admin-sidebar {
            transform: translateX(-100%);
            visibility: hidden;
            padding-top: 70px;
            transition: transform .2s, visibility .2s;
          }
          .cs-admin-sidebar.open { visibility:visible; transform: translateX(0); }
          .cs-admin-mobile-toggle {
            display: grid;
            place-items: center;
            position: fixed;
            z-index: 110;
            top: 18px;
            left: 15px;
            width: 40px;
            height: 40px;
            border: 0;
            border-radius: 9px;
            background: var(--bg-surface-muted);
            color: var(--text-primary);
          }
          .cs-admin-overlay {
            display: block;
            position: fixed;
            inset: 0;
            z-index: 90;
            border: 0;
            background: #0008;
          }
          .cs-admin-topbar { padding: 12px 15px 12px 68px; }
          .cs-admin-main { margin-left: 0; }
          .cs-admin-user { display: flex; gap: 7px; }
          .cs-admin-account-email { display: none; }
          .cs-admin-topbar h2 { font-size: 15px; }
          .cs-admin-content { padding: 20px 15px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .cs-admin-sidebar, .cs-admin-link { transition:none }
        }
      `}</style>
      </div>
  );
}

export default function AdminShell({ children, initialSession }) {
  return (
    <Suspense fallback={<div role="status" className="cs-admin-layout">Loading administration…</div>}>
      <AdminShellContent initialSession={initialSession}>{children}</AdminShellContent>
    </Suspense>
  );
}
