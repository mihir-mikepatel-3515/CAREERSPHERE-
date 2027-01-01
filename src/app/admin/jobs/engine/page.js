"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

export default function AdminJobEnginePage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (signal) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/job-engine", { cache: "no-store", signal });
      const body = await res.json();
      if (!res.ok) throw new Error(body.message || `HTTP ${res.status}`);
      if (!signal?.aborted) setData(body);
    } catch (issue) {
      if (!signal?.aborted) setError(issue.message || "Unable to load job engine metrics.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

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
  const s = data?.searchIndex;

  return (
    <div className="cs-admin-page">
      <div className="cs-admin-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1>Job Engine Control Center</h1>
          <p>Live V4 Discovery, Temporary Storage, Search Index &amp; Selective Supabase Storage telemetry.</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Link href="/admin/jobs/intelligence" className="cs-admin-btn-secondary">Matching Settings</Link>
          <button type="button" className="cs-admin-btn" disabled={loading} onClick={() => void load()}>
            {loading ? "Refreshing…" : "Refresh Metrics"}
          </button>
        </div>
      </div>

      {error && <p role="alert" className="cs-admin-alert">{error}</p>}

      {data && (
        <>
          <section className="cs-admin-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12, marginBottom: 16 }}>
            <div className="cs-admin-card">
              <h3>Active Engine</h3>
              <p><strong>{data.featureFlagEnabled ? "V4 Temporary Search" : "V3 Supabase-Backed (Shadow Ready)"}</strong></p>
              <p>Scoring: <code>v{data.scoringVersion}</code></p>
            </div>
            <div className="cs-admin-card">
              <h3>Temporary Storage</h3>
              <p>Adapter: <code>{t?.adapter}</code></p>
              <p>TTL: {t?.ttlHours}h · Added Cost: ${t?.estimatedMonthlyCostUsd?.toFixed(2)}/mo</p>
            </div>
            <div className="cs-admin-card">
              <h3>Search Index</h3>
              <p>Adapter: <code>{s?.adapter}</code></p>
              <p>Added Cost: ${s?.estimatedMonthlyCostUsd?.toFixed(2)}/mo</p>
            </div>
            <div className="cs-admin-card">
              <h3>Cloud Provisioning</h3>
              <p>Paid Services: <strong>{data.infrastructure?.paidCloudServicesProvisioned ? "Yes" : "None"}</strong></p>
              <p>Added Cost: ${data.infrastructure?.estimatedAddedMonthlyCostUsd?.toFixed(2)}/mo</p>
            </div>
          </section>

          <section className="cs-admin-card">
            <h2>Permanent Supabase Storage</h2>
            <dl style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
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
        </>
      )}
    </div>
  );
}
