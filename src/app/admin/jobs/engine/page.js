"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

export default function AdminJobEnginePage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/job-engine", { cache: "no-store" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.message || `HTTP ${res.status}`);
      setData(body);
    } catch (issue) {
      setError(issue.message || "Unable to load job engine metrics.");
    } finally {
      setLoading(false);
    }
  }, []);

  const act = useCallback(async (action) => {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const res = await fetch("/api/admin/job-engine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.message || `HTTP ${res.status}`);
      setStatus(
        action === "cleanup-expired"
          ? `Cleanup complete: removed ${body.removed} expired records.`
          : `Engine ${action === "pause" ? "paused" : "resumed"} successfully.`
      );
      await load();
    } catch (issue) {
      setError(issue.message || "Action failed.");
    } finally {
      setBusy(false);
    }
  }, [load]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/job-engine", { cache: "no-store", signal: controller.signal })
      .then(async res => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.message || `HTTP ${res.status}`);
        if (!controller.signal.aborted) setData(body);
      })
      .catch(issue => {
        if (!controller.signal.aborted) setError(issue.message || "Unable to load job engine metrics.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const p = data?.permanentStorage;
  const t = data?.temporaryStorage;
  const w = data?.worker;
  const paused = Boolean(data?.control?.paused);

  return (
    <div className="cs-admin-page">
      <div className="cs-admin-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1>Job Engine Control Center</h1>
          <p>Live V4 Discovery, Temporary Storage, Provider Health &amp; Selective Supabase Storage.</p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <Link href="/admin/jobs/intelligence" className="cs-admin-btn-secondary">Matching Settings</Link>
          <button type="button" className="cs-admin-btn-secondary" disabled={busy || loading} onClick={() => void act(paused ? "resume" : "pause")}>
            {paused ? "Resume Engine" : "Pause Engine"}
          </button>
          <button type="button" className="cs-admin-btn-secondary" disabled={busy || loading} onClick={() => void act("cleanup-expired")}>
            Cleanup Expired
          </button>
          <button type="button" className="cs-admin-btn" disabled={loading || busy} onClick={() => void load()}>
            {loading ? "Refreshing…" : "Refresh Metrics"}
          </button>
        </div>
      </div>

      {error && <p role="alert" className="cs-admin-alert">{error}</p>}
      {status && <p role="status">{status}</p>}

      {data && (
        <>
          <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12, marginBottom: 16 }}>
            <div className="cs-admin-card">
              <h3>Active Engine</h3>
              <p><strong>{data.featureFlagEnabled ? "V4 Temporary Index" : "V3 Supabase-Backed"}</strong></p>
              <p>Scoring: <code>v{data.scoringVersion}</code> · State: <strong>{paused ? "Paused" : "Running"}</strong></p>
            </div>
            <div className="cs-admin-card">
              <h3>Discovery Worker</h3>
              <p>Operational: <strong>{w?.operationalProviders ?? 0} / {w?.totalProviders ?? 0}</strong></p>
              <p>Last cycle: {w?.totalDiscovered ?? 0} jobs · Heartbeat: {w?.heartbeat ? new Date(w.heartbeat).toLocaleTimeString() : "Unavailable"}</p>
            </div>
            <div className="cs-admin-card">
              <h3>Temporary Storage</h3>
              <p>Adapter: <code>{t?.adapter}</code></p>
              <p>Records: <strong>{t?.count?.toLocaleString() ?? 0}</strong> · {t?.bytesUsed ? `${(t.bytesUsed / 1024 / 1024).toFixed(2)} MB` : "0 MB"} · ${t?.estimatedMonthlyCostUsd?.toFixed(2) ?? "0.00"}/mo</p>
            </div>
            <div className="cs-admin-card">
              <h3>Cloud Provisioning</h3>
              <p>Paid Services: <strong>{data.infrastructure?.paidCloudServicesProvisioned ? "Yes" : "None"}</strong></p>
              <p>Added Cost: ${data.infrastructure?.estimatedAddedMonthlyCostUsd?.toFixed(2)}/mo</p>
            </div>
          </section>

          <section className="cs-admin-card" style={{ marginBottom: 16 }}>
            <h2>Permanent Supabase Storage</h2>
            <dl style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
              <div><dt>Total Jobs</dt><dd><strong>{p?.totalJobs?.toLocaleString()}</strong></dd></div>
              <div><dt>Active Jobs</dt><dd><strong>{p?.activeJobs?.toLocaleString()}</strong></dd></div>
              <div><dt>Expired Jobs</dt><dd><strong>{p?.expiredJobs?.toLocaleString()}</strong></dd></div>
              <div><dt>Active Verified</dt><dd><strong>{p?.verifiedActive?.toLocaleString()}</strong></dd></div>
              <div><dt>Fresh Verified (≤30d)</dt><dd><strong>{p?.freshVerified30d?.toLocaleString()}</strong></dd></div>
              <div><dt>India Verified</dt><dd><strong>{p?.indiaVerified?.toLocaleString()}</strong></dd></div>
              <div><dt>Gujarat Verified</dt><dd><strong>{p?.gujaratVerified?.toLocaleString()}</strong></dd></div>
              <div><dt>Remote Verified</dt><dd><strong>{p?.remoteVerified?.toLocaleString()}</strong></dd></div>
              <div><dt>Missing Original Date</dt><dd><strong>{p?.missingOriginalDate?.toLocaleString()}</strong></dd></div>
            </dl>
          </section>

          {Array.isArray(w?.providers) && w.providers.length > 0 && (
            <section className="cs-admin-card">
              <h2>Provider Registry ({w.providers.length})</h2>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ textAlign: "left", borderBottom: "1px solid var(--border-subtle)" }}>
                      <th style={{ padding: "6px 8px" }}>Provider</th>
                      <th style={{ padding: "6px 8px" }}>Status</th>
                      <th style={{ padding: "6px 8px" }}>Geography</th>
                      <th style={{ padding: "6px 8px" }}>Discovered</th>
                      <th style={{ padding: "6px 8px" }}>Link</th>
                    </tr>
                  </thead>
                  <tbody>
                    {w.providers.map(prov => (
                      <tr key={prov.id} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                        <td style={{ padding: "6px 8px" }}>{prov.name}</td>
                        <td style={{ padding: "6px 8px" }}><code>{prov.status}</code></td>
                        <td style={{ padding: "6px 8px" }}>{prov.geo}</td>
                        <td style={{ padding: "6px 8px" }}>{prov.discovered ?? 0}</td>
                        <td style={{ padding: "6px 8px" }}>
                          {prov.searchUrl ? <a href={prov.searchUrl} target="_blank" rel="noreferrer">Official</a> : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
