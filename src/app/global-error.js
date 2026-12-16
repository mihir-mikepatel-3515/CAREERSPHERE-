"use client";

export default function RootGlobalError({ error, reset }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0, padding: 32, display: "grid", placeItems: "center", minHeight: "100dvh", background: "#f8fafc", color: "#0f172a" }}>
        <div style={{ maxWidth: 460, padding: 28, background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 16, textAlign: "center" }}>
          <h1 style={{ fontSize: 20, margin: "0 0 8px" }}>CareerSphere encountered an error</h1>
          <p style={{ fontSize: 13.5, color: "#475569", margin: "0 0 18px" }}>
            {error?.message || "Please reload the page to continue."}
          </p>
          <button
            type="button"
            onClick={() => reset?.()}
            style={{ padding: "9px 16px", borderRadius: 9, border: 0, background: "#2563eb", color: "#ffffff", fontWeight: 700, cursor: "pointer" }}
          >
            Reload Application
          </button>
        </div>
      </body>
    </html>
  );
}
