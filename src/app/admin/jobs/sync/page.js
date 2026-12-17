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

  async function runSync() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/job-sync", { method: "POST" });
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
        <button className="cs-admin-btn" type="button" disabled={busy} onClick={runSync}>
          <RefreshCw size={16} /> {busy ? "Syncing providers…" : "Run sync now"}
        </button>
      </div>

      {error && (
        <div className="cs-admin-card" role="alert" style={{ borderColor: "#fecaca", color: "#b91c1c" }}>
          {error}
        </div>
      )}

      <section className="cs-admin-card">
        <h2>Providers</h2>
        <div className="cs-admin-table-wrap">
          <table className="cs-admin-table">
            <thead>
              <tr>
                <th>Provider</th>
                <th>Enabled</th>
                <th>Last sync</th>
                <th>Fetched</th>
                <th>Status</th>
                <th>Errors</th>
              </tr>
            </thead>
            <tbody>
              {data?.providers?.map((provider) => {
                const log = data.logs?.find((item) => item.provider === provider.id);
                return (
                  <tr key={provider.id}>
                    <td><strong>{provider.name}</strong></td>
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
                    <td>{log?.errors?.join("; ") || "—"}</td>
                  </tr>
                );
              })}
              {!data?.providers?.length && (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: 20 }}>
                    {error ? "Connect MongoDB (MONGODB_URI) to view and sync job providers." : "Loading providers…"}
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
