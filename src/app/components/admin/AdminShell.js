"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  BriefcaseBusiness,
  Users,
  FolderOpen,
  Settings,
  LogOut,
  ArrowLeft,
  Menu,
  X,
} from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { getAdminSession, logoutAdmin } from "@/lib/adminAuth";
import ThemeToggle from "@/app/components/common/ThemeToggle";

const links = [
  { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Manage Jobs", href: "/admin/jobs", icon: BriefcaseBusiness },
  { label: "Users", href: "/admin/users", icon: Users },
  { label: "Categories", href: "/admin/categories", icon: FolderOpen },
  { label: "Settings", href: "/admin/settings", icon: Settings },
];

function AdminShellContent({ children }) {
  const pathname = usePathname() || "/admin/dashboard";
  const router = useRouter();
  const isLoginPage = pathname === "/admin/login";

  const [mobileOpen, setMobileOpen] = useState(false);
  const [session, setSession] = useState(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (isLoginPage) {
      queueMicrotask(() => setChecked(true));
      return;
    }

    const active = getAdminSession();
    if (!active) {
      router.replace("/admin/login");
      return;
    }

    queueMicrotask(() => {
      setSession(active);
      setChecked(true);
    });
  }, [isLoginPage, pathname, router]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    logoutAdmin();
    setSession(null);
    router.replace("/admin/login");
  }

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (!checked || !session) {
    return (
      <div style={{ padding: "48px 24px", textAlign: "center", color: "#475569" }}>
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
        aria-label="Toggle admin menu"
      >
        {mobileOpen ? <X /> : <Menu />}
      </button>

      <aside className={`cs-admin-sidebar ${mobileOpen ? "open" : ""}`}>
        <div className="cs-admin-brand">
          <span className="cs-admin-brand-icon">C</span>
          <span>CareerSphere</span>
        </div>

        <p className="cs-admin-label">ADMINISTRATION</p>

        <nav className="cs-admin-nav">
          {links.map(({ label, href, icon: Icon }) => {
            const active =
              pathname === href ||
              (href !== "/admin/dashboard" && pathname.startsWith(href + "/"));

            return (
              <Link
                key={href}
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
          <Link href="/" className="cs-admin-link">
            <ArrowLeft size={19} />
            <span>Back to Website</span>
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

      <div className="cs-admin-main">
        <header className="cs-admin-topbar">
          <div>
            <span className="cs-admin-topbar-label">CareerSphere / Admin</span>
            <h2>Administration Panel</h2>
          </div>
          <div className="cs-admin-user">
            <ThemeToggle />
            <span className="cs-admin-avatar">A</span>
            <span>{session?.email || "Admin"}</span>
          </div>
        </header>

        <main className="cs-admin-content">{children}</main>
      </div>

      <style jsx global>{`
        .cs-admin-layout {
          min-height: 100vh;
          background: #f5f7fb;
          color: #172b4d;
          display: flex;
        }
        .cs-admin-sidebar {
          width: 255px;
          background: #102a43;
          color: white;
          padding: 26px 17px;
          display: flex;
          flex-direction: column;
          flex-shrink: 0;
          min-height: 100vh;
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
          background: #3b82f6;
          border-radius: 10px;
        }
        .cs-admin-label {
          color: #9fb3c8;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 1.5px;
          padding: 0 12px;
          margin-bottom: 13px;
        }
        .cs-admin-nav { display: grid; gap: 7px; }
        .cs-admin-link {
          display: flex;
          align-items: center;
          gap: 13px;
          color: #d9e2ec;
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
          color: white;
          background: #2563eb;
        }
        .cs-admin-sidebar-bottom {
          margin-top: auto;
          padding-top: 30px;
          border-top: 1px solid #334e68;
          display: grid;
          gap: 8px;
        }
        .cs-admin-main { min-width: 0; flex: 1; }
        .cs-admin-topbar {
          min-height: 82px;
          padding: 15px 30px;
          background: white;
          border-bottom: 1px solid #e5eaf1;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .cs-admin-topbar-label {
          font-size: 11px;
          color: #627d98;
        }
        .cs-admin-topbar h2 {
          margin: 5px 0 0;
          font-size: 19px;
        }
        .cs-admin-user {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 13px;
          font-weight: 600;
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
        .cs-admin-content { padding: 30px; }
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
            position: fixed;
            z-index: 100;
            top: 0;
            bottom: 0;
            left: 0;
            transform: translateX(-100%);
            transition: transform .25s;
          }
          .cs-admin-sidebar.open { transform: translateX(0); }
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
            background: #102a43;
            color: white;
          }
          .cs-admin-overlay {
            display: block;
            position: fixed;
            inset: 0;
            z-index: 90;
            border: 0;
            background: #0008;
          }
          .cs-admin-topbar { padding-left: 68px; }
          .cs-admin-user { display: none; }
          .cs-admin-content { padding: 20px 15px; }
        }
      `}</style>
      </div>
  );
}

export default function AdminShell({ children }) {
  return (
    <Suspense
      fallback={
        <div className="cs-admin-layout">
          <div className="cs-admin-main">
            <main className="cs-admin-content">{children}</main>
          </div>
        </div>
      }
    >
      <AdminShellContent>{children}</AdminShellContent>
    </Suspense>
  );
}
