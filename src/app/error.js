"use client";

import Link from "next/link";

export default function GlobalSegmentError({ error, reset }) {
  return (
    <main className="cs-public-page" style={{ minHeight: "70vh", display: "grid", placeItems: "center", padding: "32px 16px" }}>
      <section className="cs-public-card" style={{ maxWidth: 520, width: "100%", textAlign: "center" }} role="alert">
        <span className="section-eyebrow">UNEXPECTED ERROR</span>
        <h1 style={{ marginTop: 8 }}>Something went wrong</h1>
        <p style={{ marginTop: 10 }}>
          {error?.message || "An unexpected error occurred while loading this view."}
        </p>
        <div className="cs-public-cta-actions" style={{ justifyContent: "center", marginTop: 20 }}>
          <button type="button" className="primary-btn" onClick={() => reset?.()}>
            Try Again
          </button>
          <Link href="/" className="secondary-btn">
            Back to Home
          </Link>
        </div>
      </section>
    </main>
  );
}
