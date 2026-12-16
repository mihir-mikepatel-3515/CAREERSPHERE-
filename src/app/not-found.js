import Link from "next/link";

export const metadata = {
  title: "Page Not Found | CareerSphere",
  description: "The page you requested could not be found.",
};

export default function NotFoundPage() {
  return (
    <main className="cs-public-page" style={{ minHeight: "75vh", display: "grid", placeItems: "center", padding: "32px 16px" }}>
      <section className="cs-public-card" style={{ maxWidth: 520, width: "100%", textAlign: "center" }}>
        <span className="section-eyebrow">404 · ROUTE NOT FOUND</span>
        <h1 style={{ marginTop: 8 }}>We couldn&apos;t find that page.</h1>
        <p style={{ marginTop: 10 }}>
          The link may have moved, expired, or was typed incorrectly. Return to CareerSphere below.
        </p>
        <div className="cs-public-cta-actions" style={{ justifyContent: "center", marginTop: 22 }}>
          <Link href="/" className="primary-btn">
            Back to Home
          </Link>
          <Link href="/candidate/dashboard" className="secondary-btn">
            Candidate Dashboard
          </Link>
          <Link href="/jobs" className="secondary-btn">
            Find Jobs
          </Link>
        </div>
      </section>
    </main>
  );
}
