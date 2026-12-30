"use client";

import SectionReveal from "./SectionReveal";
import styles from "./Support.module.css";
import Link from "next/link";
import { defaults } from "@/lib/siteDefaults";
import { useWebsite } from "@/context/Website";

function FooterLink({ href, landing, prefetch, children }) {
  if (landing && href.startsWith("/#")) return <a href={href}>{children}</a>;
  return <Link href={href} prefetch={landing ? false : prefetch}>{children}</Link>;
}

export default function Footer({ member = false, landing = false, year }) {
  const published = useWebsite();
  const copy = landing ? published : defaults;
  const groups = new Map();
  for (const link of copy.links) {
    if (!groups.has(link.group)) groups.set(link.group, []);
    groups.get(link.group).push(link);
  }
  const currentYear = year ?? new Date().getFullYear();

  return (
    <SectionReveal as="footer" className={`footer cs-compact-footer ${styles.footer}`}>
      <div className="footer-container cs-compact-footer-grid">
        <div className="footer-brand">
          <Link href="/" className="footer-logo">
            Career<span>Sphere</span>
          </Link>

          <p>{copy.footer}</p>
          {copy.support && <p>{copy.support}</p>}
        </div>

        {[...groups].map(([group, links]) => (
          <nav key={group} className="footer-links" aria-label={member && group === "Resources" ? "Member resources" : group}>
            <h3>{group}</h3>
            {member && group === "Resources" && <>
              <Link href="/candidate/settings">Settings</Link>
              <Link href="/help">Help</Link>
            </>}
            {links.map(({ href, label }, index) => (
              <FooterLink key={index} href={href} landing={landing} prefetch={group === "Products" ? !href.startsWith("/candidate/") : undefined}>
                {label}
              </FooterLink>
            ))}
          </nav>
        ))}
      </div>
      <div className="footer-bottom cs-compact-footer-bottom">
        <p>© {currentYear} CareerSphere. All rights reserved.</p>
        <div className="cs-compact-footer-legal">
          <button
            type="button"
            className="cs-footer-pref-btn"
            aria-label="Change cookie and diagnostics preferences"
            onClick={() => window.dispatchEvent(new Event("cs-consent"))}
          >
            Cookie Preferences
          </button>
          <FooterLink href="/privacy" landing={landing}>Privacy Policy</FooterLink>
          <FooterLink href="/terms" landing={landing}>Terms and Conditions</FooterLink>
        </div>
      </div>
    </SectionReveal>
  );
}
