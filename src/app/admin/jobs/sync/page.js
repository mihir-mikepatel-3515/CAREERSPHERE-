"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

export default function AdminJobSyncPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (signal) => {
    try {
      const response = await fetch("/api/admin/job-sync", { cache: "no-store", signal });
      const payload = await response.json();
      if (!response.ok || !Array.isArray(payload.providers)) throw new Error();
      if (!signal?.aborted) {
        setData(payload);
        setError("");
      }
    } catch {
      if (!signal?.aborted) setError("Unable to load sync information. Please try again.");
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) void load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);

  async function reload() {
    setBusy(true);
    try { await load(); } finally { setBusy(false); }
  }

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
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const enabled = !provider.enabled;
      const response = await fetch("/api/admin/job-sync", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ provider: provider.id, enabled }),
      });
      if (!response.ok || !(await response.json()).success) throw new Error();
      setData(current => ({
        ...current,
        providers: current.providers.map(item => item.id === provider.id ? { ...item, enabled } : item),
      }));
    } catch {
      setError("Could not confirm the provider change. Reload to check the saved setting.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="cs-admin-page-head">
        <div>
          <h1>Job Sync</h1>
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



      {!data && !error && <p role="status">Loading job providers…</p>}
      {error && (
        <div className="cs-admin-card" role="alert" style={{ borderColor: "var(--border-subtle)", color: "var(--text-primary)" }}>
          {error} <button type="button" className="cs-admin-btn-secondary" onClick={reload} disabled={busy}>Retry loading</button>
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
                        disabled={busy}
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
