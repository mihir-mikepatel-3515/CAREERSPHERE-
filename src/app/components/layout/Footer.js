"use client";

import { useWebsite } from "@/context/Website";
import Link from "next/link";

const currentYear = 2026;

export default function Footer() {
  const content=useWebsite();
  const copy={...content,links:content.links.filter(item=>!/^\/(?:cover-letter|resources|candidate\/(?:ats|cover-letters|portfolio|interview|applications|ai-chat|career-development))/.test(item.href))};
  const groups = [...new Set(copy.links.map(item => item.group))];
  return (
    <footer className="footer cs-compact-footer">
      <div className="footer-container cs-compact-footer-grid">
        <div className="footer-brand">
          <Link href="/" className="footer-logo">
            Career<span>Sphere</span>
          </Link>

          <p>{copy.footer}</p>
          {copy.support && <p>{copy.support}</p>}

          <Link href="/register" className="cs-footer-cta">
            Build My Resume
          </Link>
        </div>

        {groups.map(group => (
          <div key={group} className="footer-links">
            <h3>{group}</h3>
            {copy.links.filter(link => link.group === group).map(({label,href},index) =>
              href.startsWith("/") ? <Link key={index} href={href}>{label}</Link> :
                <a key={index} href={href} target="_blank" rel="noopener noreferrer">{label}</a>
            )}
          </div>
        ))}
      </div>

      <div className="footer-bottom cs-compact-footer-bottom">
        <p>© {currentYear} CareerSphere. All rights reserved.</p>
        <div className="cs-compact-footer-legal">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </div>
      </div>
    </footer>
  );
}
