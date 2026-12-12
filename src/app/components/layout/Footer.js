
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
          <Link href="/jobs">Find Jobs</Link>
          <Link href="/candidate/resume">AI Resume Builder</Link>
          <Link href="/candidate/portfolio">Portfolio Builder</Link>
          <Link href="/candidate/dashboard">Dashboard</Link>
        </div>

        <div className="footer-links">
          <h3>Explore</h3>
          <Link href="/jobs?region=india">Jobs in India</Link>
          <Link href="/jobs?region=international">International Jobs</Link>
          <Link href="/jobs?region=remote">Remote Jobs</Link>
          <Link href="/register">Create Account</Link>
        </div>

        <div className="footer-links">
          <h3>CareerSphere</h3>
          <Link href="/about">About Us</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms of Use</Link>
        </div>
      </div>

      <div className="footer-bottom">
        <p>© {currentYear} CareerSphere. All rights reserved.</p>
        <p>Designed to support your next career move.</p>
      </div>
    </footer>
  );
}
