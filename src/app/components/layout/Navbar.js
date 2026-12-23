"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import CandidateIdentity from "./CandidateIdentity";
import { getProfileData } from "@/lib/profileManager";
import ThemeToggle from "@/app/components/common/ThemeToggle";

const groups=[
  ["Resume & CV", [["Resume / CV Builder","/candidate/resume"],["Professional CV","/candidate/resume?kind=cv"],["Templates","/templates"],["Resume examples","/resume-examples"],["ATS & content review","/candidate/ats"]]],
  ["Career tools", [["Master Profile","/candidate/profile"],["Cover Letter Builder","/candidate/cover-letters"],["Cover letter examples","/cover-letter-examples"],["Online portfolio","/candidate/portfolio"],["Saved documents","/candidate/documents"]]],
  ["Resources", [["Career resources","/resources"],["Help center","/help"],["FAQs","/faq"],["Contact","/contact"]]],
];

export default function Navbar() {
  const pathname = usePathname() || "/";
  const { currentUser: member, logoutUser } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [personal, setPersonal] = useState(null);
  const [menu,openMenu]=useState("");
  const nav=useRef(null);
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
      if(!nav.current?.contains(event.target))openMenu("");
      if (!accountRef.current?.contains(event.target)) setAccountOpen(false);
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") { setAccountOpen(false); setMobileOpen(false);openMenu(""); }
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  function closeMenus(){openMenu("");setMobileOpen(false)}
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
        <nav ref={nav} className="navbar-links" aria-label="Main navigation" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))openMenu("")}}>
          {member?.role==="admin"?<Link href="/admin/dashboard">Admin dashboard</Link>:groups.map(([label,links],i)=>
            <div className="career-nav" key={label}>
              <button aria-controls={"nav-links-"+i} aria-expanded={menu===label} onClick={()=>openMenu(menu===label?"":label)}>{label} <span aria-hidden>⌄</span></button>
              <div id={"nav-links-"+i} hidden={menu!==label}>
                {links.map(([text,href])=><Link key={href} href={href} onClick={closeMenus} aria-current={pathname===href?"page":undefined}>{text}</Link>)}
              </div>
            </div>)}
          <Link href={member&&member.role!=="admin"?"/candidate/jobs":"/jobs"} onClick={closeMenus}>Find jobs</Link>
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
            onClose={() => { setAccountOpen(false); setMobileOpen(false);openMenu(""); }} />
          {accountOpen && (
            <div id="cs-profile-dropdown" className="cs-profile-dropdown" onClick={() => setAccountOpen(false)}>
              <div className="cs-dropdown-member">{member.email}</div>
              {member.role === "admin" ? <Link href="/admin/dashboard">Admin dashboard</Link>:<>
              <Link href="/candidate/dashboard">Dashboard</Link>
              <Link href="/candidate/profile">My profile</Link>
              <Link href="/candidate/documents">Saved documents</Link><Link href="/candidate/settings">Account Settings</Link></>}
              <button type="button" onClick={async () => { await logoutUser(); window.location.replace("/login"); }}>Sign Out</button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
