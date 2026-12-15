
import Link from "next/link";

const currentYear = new Date().getFullYear();

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-container">
        <div className="footer-brand">
          <Link href="/" className="footer-logo">
            Career<span>Sphere</span>
          </Link>

          <p>
            Your career journey, all in one place. Discover opportunities,
            build your resume, and create a professional portfolio.
          </p>

          <div className="footer-tagline">
            Build your career. Shape your future.
          </div>
        </div>

        <div className="footer-links">
          <h3>For Candidates</h3>
          <Link href="/templates">Resume Templates</Link>
          <Link href="/resume-examples">Resume Examples</Link>
          <Link href="/cover-letter-examples">Cover Letter Examples</Link>
          <Link href="/resources">Career Resources &amp; Help</Link>
          <Link href="/candidate/resume">Resume Studio</Link>
          <Link href="/candidate/cover-letters">Cover Letter Studio</Link>
          <Link href="/candidate/portfolio">Portfolio Studio</Link>
          <Link href="/candidate/ats">ATS Resume Check</Link>
          <Link href="/candidate/interview">Interview Practice</Link>
          <Link href="/candidate/career-development">Career Development</Link>
          <Link href="/candidate/applications">Application Tracker</Link>
          <Link href="/candidate/saved-jobs">Saved Jobs</Link>
          <Link href="/candidate/notifications">Notifications</Link>
          <Link href="/candidate/settings">Account Settings</Link>
        </div>

        <div className="footer-links">
          <h3>Explore</h3>
          <Link href="/jobs">Find Jobs</Link>
          <Link href="/jobs?region=india">Jobs in India</Link>
          <Link href="/jobs?region=remote">Worldwide Remote Jobs</Link>
          <Link href="/candidate/dashboard">Workspace</Link>
        </div>

        <div className="footer-links">
          <h3>CareerSphere</h3>
          <Link href="/about">About Us</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms of Use</Link>
          <Link href="/admin/login">Admin Portal</Link>
        </div>
      </div>

      <div className="footer-bottom">
        <p>© {currentYear} CareerSphere. All rights reserved.</p>
        <p>Designed to support your next career move.</p>
      </div>
    </footer>
  );
}
