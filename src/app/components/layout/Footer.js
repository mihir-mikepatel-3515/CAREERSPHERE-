"use client";

import Link from "next/link";

const QUICK_LINKS = [
  { label: "Home", href: "/" },
  { label: "Resume / CV Builder", href: "/candidate/resume" },
  { label: "Find Jobs", href: "/jobs" },
  { label:"Cover letters", href:"/candidate/cover-letters" },
  { label:"Online portfolio", href:"/candidate/portfolio" },
  { label:"Career resources", href:"/resources" },
  { label: "Templates", href: "/templates" },
];

const SUPPORT_LINKS = [
  { label: "About Us", href: "/about" },
  { label: "Contact Us", href: "/contact" },
  { label: "Help & Support", href: "/help" },
  { label: "FAQ", href: "/faq" },
];

const LEGAL_LINKS = [
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms and Conditions", href: "/terms" },
];

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="footer cs-compact-footer">
      <div className="footer-container cs-compact-footer-grid">
        <div className="footer-brand">
          <Link href="/" className="footer-logo">
            Career<span>Sphere</span>
          </Link>

          <p>
            Build ATS-friendly resumes and CVs in minutes, and discover your
            next job opportunity.
          </p>
        </div>

        <div className="footer-links">
          <h3>Quick Links</h3>
          {QUICK_LINKS.map((item) => (
            <Link key={item.href} href={item.href}>
              {item.label}
            </Link>
          ))}
        </div>

        <div className="footer-links">
          <h3>Support &amp; Company</h3>
          {SUPPORT_LINKS.map((item) => (
            <Link key={item.href} href={item.href}>
              {item.label}
            </Link>
          ))}
        </div>

        <div className="footer-links">
          <h3>Legal</h3>
          {LEGAL_LINKS.map((item) => (
            <Link key={item.href} href={item.href}>
              {item.label}
            </Link>
          ))}
          <button
            type="button"
            className="cs-footer-pref-btn"
            aria-label="Change cookie and diagnostics preferences"
            onClick={() => window.dispatchEvent(new Event("cs-consent"))}
          >
            Cookie Preferences
          </button>
        </div>
      </div>

      <div className="footer-bottom cs-compact-footer-bottom">
        <p>© {currentYear} CareerSphere. All rights reserved.</p>
        <div className="cs-compact-footer-legal">
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms and Conditions</Link>
        </div>
      </div>
    </footer>
  );
}
