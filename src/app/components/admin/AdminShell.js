"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  BriefcaseBusiness,
  Users,
  FolderOpen,
  Settings,
  LogOut,
  ArrowLeft,
  Menu,
  X
} from "lucide-react";
import { Suspense, useState } from "react";

const links = [
  { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Manage Jobs", href: "/admin/jobs", icon: BriefcaseBusiness },
  { label: "Users", href: "/admin/users", icon: Users },
  { label: "Categories", href: "/admin/categories", icon: FolderOpen },
  { label: "Settings", href: "/admin/settings", icon: Settings }
];

function AdminShellContent({ children }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="cs-admin-layout">
      <button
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
            const active = pathname === href ||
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
          <Link href="/admin/login" className="cs-admin-link">
            <LogOut size={19} />
            <span>Logout</span>
          </Link>
        </div>
      </aside>

      {mobileOpen && (
        <button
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
            <span className="cs-admin-avatar">A</span>
            <span>Administrator</span>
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
    <Suspense fallback={<div style={{ padding: "24px" }}>Loading admin panel...</div>}>
      <AdminShellContent>{children}</AdminShellContent>
    </Suspense>
  );
}
