"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

export default function AdminJobSyncPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/job-sync", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message);
      setData(payload);
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load sync information.");
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/job-sync", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message);
        if (!cancelled) {
          setData(payload);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Unable to load sync information.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function runAction(action) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/job-sync", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message);
      await load();
    } catch (err) {
      setError(err.message || "Sync failed.");
    } finally {
      setBusy(false);
    }
  }

  async function toggle(provider) {
    const enabled = !provider.enabled;
    const response = await fetch("/api/admin/job-sync", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ provider: provider.id, enabled }),
    });
    const payload = await response.json();
    if (!response.ok) {
      setError(payload.message);
    } else {
      setData((current) => ({
        ...current,
        providers: current.providers.map((item) =>
          item.id === provider.id ? { ...item, enabled } : item
        ),
      }));
    }
  }

  return (
    <div>
      <div className="cs-admin-page-head">
        <div>
          <h1>Job Sync</h1>
          <p>{data?.total ?? "—"} indexed jobs</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="cs-admin-btn-secondary" type="button" disabled={busy} onClick={() => runAction("enqueue")}>
            Enqueue providers
          </button>
          <button className="cs-admin-btn" type="button" disabled={busy} onClick={() => runAction("next-batch")}>
            <RefreshCw size={16} /> {busy ? "Processing…" : "Run next batch"}
          </button>
          <button className="cs-admin-btn-secondary" type="button" disabled={busy} onClick={() => runAction("retry-failed")}>
            Retry failed units
          </button>
        </div>
      </div>

      <section className="cs-admin-stats">
        {Object.entries(data?.sourceTotals || {}).map(([source, total]) => (
          <div className="cs-admin-stat-card" key={source}>
            <span>{source}</span><strong>{total}</strong><small>Active source jobs</small>
          </div>
        ))}
      </section>

      {error && (
        <div className="cs-admin-card" role="alert" style={{ borderColor: "#fecaca", color: "#b91c1c" }}>
          {error}
        </div>
      )}

      <section className="cs-admin-card">
        <h2>Providers</h2>
        <div className="cs-admin-table-wrap" role="region" aria-label="Job providers" tabIndex={0}>
          <table className="cs-admin-table">
            <thead>
              <tr>
                <th>Provider</th>
                <th>Enabled</th>
                <th>Last sync</th>
                <th>Fetched</th>
                <th>Status</th>
                <th>Queue</th>
                <th>Errors</th>
              </tr>
            </thead>
            <tbody>
              {data?.providers?.map((provider) => {
                const log = data.logs?.find((item) => item.provider === provider.id);
                return (
                  <tr key={provider.id}>
                  <td><strong>{provider.name}</strong>{!provider.configured && <small style={{ display: "block" }}>Credentials not configured</small>}</td>
                    <td>
                      <input
                        type="checkbox"
                        checked={provider.enabled}
                        onChange={() => toggle(provider)}
                        aria-label={`Enable ${provider.name}`}
                      />
                    </td>
                    <td>{log?.createdAt ? new Date(log.createdAt).toLocaleString() : "Never"}</td>
                    <td>{log?.fetched ?? "—"}</td>
                    <td>{log?.status || "—"}</td>
                    <td>{provider.queue?.processing || 0} processing · {provider.queue?.queued || 0} queued · {provider.queue?.failed || 0} failed</td>
                    <td>{log?.errors?.join("; ") || "—"}</td>
                  </tr>
                );
              })}
              {!data?.providers?.length && (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", padding: 20 }}>
                    {error ? "Connect Supabase and apply the job sync migrations to view sync status." : "Loading providers…"}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
