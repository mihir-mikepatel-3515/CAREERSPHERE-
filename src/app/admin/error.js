"use client";

import Link from "next/link";

export default function AdminError({ error, reset }) {
  return (
    <div className="cs-admin-card" style={{ maxWidth: 520, margin: "32px auto", textAlign: "center" }} role="alert">
      <h2>Admin Portal Error</h2>
      <p style={{ marginTop: 8 }}>{error?.message || "Unable to load admin view."}</p>
      <div className="cs-admin-actions" style={{ justifyContent: "center", marginTop: 18 }}>
        <button type="button" className="cs-admin-btn" onClick={() => reset?.()}>
          Try Again
        </button>
        <Link href="/admin/dashboard" className="cs-admin-btn-secondary">
          Admin Dashboard
        </Link>
      </div>
    </div>
  );
}
