"use client";

import SectionReveal from "./SectionReveal";
import styles from "./Support.module.css";
import Link from "next/link";

const PRODUCT_LINKS = [
  { label: "Resume Builder", href: "/candidate/resume" },
  { label: "Cover Letter Builder", href: "/candidate/cover-letters" },
  { label: "Portfolio Builder", href: "/candidate/portfolio" },
  { label: "Job Finder", href: "/jobs" },
];

const RESOURCE_LINKS = [
  { label: "Resume Templates", href: "/templates" },
  { label: "Portfolio Templates", href: "/templates?type=portfolio" },
  { label: "Frequently Asked Questions", href: "/#faq" },
  { label: "Career Resources", href: "/resources" },
];

const COMPANY_LEGAL_LINKS = [
  { label: "About Us", href: "/about" },
  { label: "Contact Us", href: "/#contact" },
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms and Conditions", href: "/terms" },
];

export default function Footer({ member = false }) {
  const currentYear = new Date().getFullYear();

  return (
    <SectionReveal as="footer" className={`footer cs-compact-footer ${styles.footer}`}>
      <div className="footer-container cs-compact-footer-grid">
        <div className="footer-brand">
          <Link href="/" className="footer-logo">
            Career<span>Sphere</span>
          </Link>

          <p>
            One Master Profile for ATS-ready resumes, tailored
            cover letters, a live online portfolio, and job search.
          </p>
        </div>

        <div className="footer-links">
          <h3>Products</h3>
          {PRODUCT_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              prefetch={!item.href.startsWith("/candidate/")}
            >
              {item.label}
            </Link>
          ))}
        </div>

        <nav className="footer-links" aria-label={member ? "Member resources" : "Resources"}>
          <h3>Resources</h3>
          {member && <Link href="/candidate/settings">Settings</Link>}
          {member && <Link href="/help">Help</Link>}
          {RESOURCE_LINKS.map((item) => (
            <Link key={item.href} href={item.href}>
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="footer-links">
          <h3>Company &amp; Legal</h3>
          {COMPANY_LEGAL_LINKS.map((item) => (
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
    </SectionReveal>
  );
}
