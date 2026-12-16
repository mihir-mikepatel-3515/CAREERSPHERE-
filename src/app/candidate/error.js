"use client";

import Link from "next/link";

export default function CandidateError({ error, reset }) {
  return (
    <div className="cs-page">
      <section className="cs-panel" style={{ maxWidth: 540, margin: "32px auto", textAlign: "center" }} role="alert">
        <p className="cs-eyebrow">WORKSPACE ERROR</p>
        <h2>Unable to load this candidate studio</h2>
        <p style={{ marginTop: 8 }}>{error?.message || "Please try reloading this module."}</p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 18 }}>
          <button type="button" className="cs-primary-button" onClick={() => reset?.()}>
            Retry
          </button>
          <Link href="/candidate/dashboard" className="cs-secondary-button">
            Back to Dashboard
          </Link>
        </div>
      </section>
    </div>
  );
}
