
import Link from "next/link";

const navigationLinks = [
  { label: "Home", href: "/" },
  { label: "Find Jobs", href: "/jobs" },
  { label: "AI Resume", href: "/candidate/resume" },
  { label: "Portfolio", href: "/candidate/portfolio" },
];

export default function Navbar() {
  return (
    <header className="navbar">
      <Link href="/" className="navbar-logo" aria-label="CareerSphere Home">
        <span className="brand-mark">C</span>
        <span>Career<span className="brand-highlight">Sphere</span></span>
      </Link>

      <nav className="navbar-links" aria-label="Main navigation">
        {navigationLinks.map((item) => (
          <Link href={item.href} key={item.href}>
            {item.label}
          </Link>
        ))}
      </nav>

      <div className="navbar-actions">
        <Link href="/signin" className="login-link">
          Sign In
        </Link>
        <Link href="/register" className="register-btn">
          Get Started
        </Link>
      </div>
    </header>
  );
}
