import Link from "next/link";

const currentYear = 2026;

export default function Footer() {
  return (
    <footer className="footer cs-compact-footer">
      <div className="footer-container cs-compact-footer-grid">
        <div className="footer-brand">
          <Link href="/" className="footer-logo">
            Career<span>Sphere</span>
          </Link>

          <p>
            One verified Master Profile powering resumes, cover letters, live
            portfolios, and focused job applications.
          </p>

          <Link href="/register" className="cs-footer-cta">
            Build My Resume
          </Link>
        </div>

        <div className="footer-links">
          <h3>Resumes</h3>
          <Link href="/templates">All Templates</Link>
          <Link href="/resume-examples">Resume Examples</Link>
          <Link href="/candidate/resume">Resume Studio</Link>
          <Link href="/candidate/ats">ATS Checker</Link>
        </div>

        <div className="footer-links">
          <h3>Studios</h3>
          <Link href="/cover-letter-examples">Cover Letters</Link>
          <Link href="/candidate/cover-letters">Letter Studio</Link>
          <Link href="/candidate/portfolio">Portfolio Studio</Link>
          <Link href="/candidate/interview">Interview Studio</Link>
        </div>

        <div className="footer-links">
          <h3>Jobs &amp; Growth</h3>
          <Link href="/jobs">Find Jobs</Link>
          <Link href="/jobs?region=india">Jobs in India</Link>
          <Link href="/jobs?region=remote">Remote Jobs</Link>
          <Link href="/candidate/applications">Application Tracker</Link>
        </div>

        <div className="footer-links">
          <h3>Support</h3>
          <Link href="/resources">Career Guides</Link>
          <Link href="/about">About Us</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/privacy">Privacy &amp; Terms</Link>
          <Link href="/admin/login">Admin Portal</Link>
        </div>
      </div>

      <div className="footer-bottom cs-compact-footer-bottom">
        <p>© {currentYear} CareerSphere. All rights reserved.</p>
        <div className="cs-compact-footer-legal">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/admin/login">Admin</Link>
        </div>
      </div>
    </footer>
  );
}
