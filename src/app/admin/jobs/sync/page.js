"use client";

import { useCallback, useEffect, useState } from "react";
import { Pause, Play, RefreshCw, Save } from "lucide-react";
import { PORTAL_DIRECTORY } from "@/lib/jobs/source-directory.mjs";

const INTERVALS = [1, 5, 15, 30, 60];

export default function AdminJobSyncPage() {
  const [data, setData] = useState(null);
  const [schedule, setSchedule] = useState({
    enabled: true,
    paused: false,
    intervalMinutes: 30,
    lastSyncAt: null,
    nextSyncAt: null,
  });
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (signal) => {
    try {
      const response = await fetch("/api/admin/job-sync", { cache: "no-store", signal });
      const payload = await response.json();
      if (!response.ok || !Array.isArray(payload.providers)) throw new Error();
      if (!signal?.aborted) {
        setData(payload);
        if (payload.schedule) setSchedule(payload.schedule);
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

  async function saveSchedule() {
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      const response = await fetch("/api/admin/job-sync", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          enabled: schedule.enabled,
          paused: schedule.paused,
          intervalMinutes: Number(schedule.intervalMinutes),
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || payload.error || "Unable to save schedule.");
      if (payload.schedule) setSchedule(payload.schedule);
      setStatusMsg("Synchronization settings saved.");
    } catch (err) {
      setError(err.message || "Unable to save schedule.");
    } finally {
      setBusy(false);
    }
  }

  async function runAction(action, provider) {
    setBusy(true);
    setError("");
    setStatusMsg("");
    try {
      const response = await fetch("/api/admin/job-sync", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, providers: provider ? [provider.id] : undefined }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || payload.error || "Sync failed.");
      if (action === "probe") {
        const label = {
          reachable:`${payload.valid} listings with specific recruitment links from ${payload.received} returned.`,
          empty:"The source returned no listings for the configured feed.",
          invalid:"None of the returned listings passed link validation.",
          "not-configured":"Check provider authorization or feed settings.",
          "rate-limited":"The provider is rate limiting requests.",
          unavailable:"The provider could not be reached.",
        };
        setStatusMsg(`${provider.name} · ${label[payload.status] || "Feed check unavailable."}`);
        return;
      }
      await load();
      setStatusMsg(
        action === "pause"
          ? "Automatic job synchronization paused."
          : action === "resume"
            ? "Automatic job synchronization resumed."
            : payload.results?.length
              ? `Sync completed. ${payload.results.reduce((total, unit) => total + unit.fetched, 0)} fetched, ${payload.results.reduce((total, unit) => total + unit.failed, 0)} failed.`
              : "No due work ran. Check the provider schedule and queue."
      );
    } catch (err) {
      setError(err.message || "Sync failed.");
    } finally {
      setBusy(false);
    }
  }

  async function updateProvider(provider, patch) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/job-sync", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ provider: provider.id, ...patch }),
      });
      if (!response.ok || !(await response.json()).success) throw new Error();
      setData((current) => ({
        ...current,
        providers: current.providers.map((item) => (item.id === provider.id ? { ...item, ...patch } : item)),
      }));
    } catch {
      setError("Could not confirm the provider change. Reload to check the saved setting.");
    } finally {
      setBusy(false);
    }
  }

  const latestLog = data?.logs?.[0];

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <div className="cs-admin-page-head">
        <div>
          <h1>Job Synchronization Settings</h1>
          <p style={{ margin: "4px 0 0", color: "var(--text-secondary)", fontSize: 13.5 }}>
            Set the automatic sync cadence and review provider health. Pausing holds queued automatic work. Fetch Now is a manual run and still respects provider intervals.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="cs-admin-btn" type="button" disabled={busy} onClick={() => runAction("fetch-now")}>
            <RefreshCw size={16} /> {busy ? "Processing…" : "Fetch Now"}
          </button>
          {schedule.paused ? (
            <button className="cs-admin-btn-secondary" type="button" disabled={busy} onClick={() => runAction("resume")}>
              <Play size={15} /> Resume
            </button>
          ) : (
            <button className="cs-admin-btn-secondary" type="button" disabled={busy} onClick={() => runAction("pause")}>
              <Pause size={15} /> Pause
            </button>
          )}
          <button className="cs-admin-btn-secondary" type="button" disabled={busy} onClick={() => runAction("enqueue")}>
            Enqueue providers
          </button>
          <button className="cs-admin-btn-secondary" type="button" disabled={busy} onClick={() => runAction("next-batch")}>
            Run next batch
          </button>
          <button className="cs-admin-btn-secondary" type="button" disabled={busy} onClick={() => runAction("retry-failed")}>
            Retry failed
          </button>
        </div>
      </div>

      {!data && !error && <p role="status">Loading job providers…</p>}
      {statusMsg && <p role="status" style={{ margin: 0, fontWeight: 600, color: "var(--accent-primary)" }}>{statusMsg}</p>}
      {error && (
        <div className="cs-admin-card" role="alert" style={{ borderColor: "var(--border-subtle)", color: "var(--text-primary)" }}>
          {error} <button type="button" className="cs-admin-btn-secondary" onClick={reload} disabled={busy}>Retry loading</button>
        </div>
      )}

      <section className="cs-admin-card" style={{ display: "grid", gap: 14 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
          <div><small style={{ color: "var(--text-secondary)" }}>Total Jobs</small><div style={{ fontSize: 22, fontWeight: 700 }}>{data?.total ?? "—"}</div></div>
          <div><small style={{ color: "var(--text-secondary)" }}>Last Sync</small><div style={{ fontSize: 13.5, fontWeight: 600 }}>{schedule.lastSyncAt ? new Date(schedule.lastSyncAt).toLocaleString() : "Never"}</div></div>
          <div><small style={{ color: "var(--text-secondary)" }}>Next Sync</small><div style={{ fontSize: 13.5, fontWeight: 600 }}>{schedule.paused ? "Paused" : schedule.enabled && schedule.nextSyncAt ? new Date(schedule.nextSyncAt).toLocaleString() : "Disabled"}</div></div>
          <div><small style={{ color: "var(--text-secondary)" }}>Latest Fetched</small><div style={{ fontSize: 22, fontWeight: 700 }}>{latestLog?.fetched ?? "—"}</div></div>
        </div>

        <div style={{ display: "flex", gap: 18, flexWrap: "wrap", alignItems: "center", paddingTop: 10, borderTop: "1px solid var(--border-subtle)" }}>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13.5, fontWeight: 600 }}>
            <input
              type="checkbox"
              disabled={busy}
              checked={schedule.enabled}
              onChange={(e) => setSchedule((s) => ({ ...s, enabled: e.target.checked }))}
            />
            Automatic fetching enabled
          </label>

          <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13.5, fontWeight: 600 }}>
            Interval
            <select
              disabled={busy}
              aria-label="Sync interval"
              value={schedule.intervalMinutes}
              onChange={(e) => setSchedule((s) => ({ ...s, intervalMinutes: Number(e.target.value) }))}
              style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid var(--border-subtle)", background: "var(--input-bg)", color: "var(--text-primary)" }}
            >
              {INTERVALS.map((m) => (
                <option key={m} value={m}>{m} {m === 1 ? "minute" : "minutes"}</option>
              ))}
            </select>
          </label>

          <button type="button" className="cs-admin-btn" disabled={busy} onClick={saveSchedule}>
            <Save size={15} /> Save Settings
          </button>
        </div>
      </section>

      <section className="cs-admin-card">
        <h2>Providers</h2>
        <div className="cs-admin-table-wrap" role="region" aria-label="Job providers" tabIndex={0}>
          <table className="cs-admin-table">
            <thead>
              <tr>
                <th>Provider</th>
                <th>Enabled</th>
                <th>Provider interval</th>
                <th>Jobs</th>
                <th>Last sync</th>
                <th>Fetched</th>
                <th>Status</th>
                <th>Queue</th>
                <th>Errors</th>
                <th>Action</th>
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
                        onChange={() => updateProvider(provider, { enabled: !provider.enabled })}
                        aria-label={`Enable ${provider.name}`}
                      />
                    </td>
                    <td>
                      <select
                        aria-label={`Sync interval for ${provider.name}`}
                        disabled={busy || !provider.configured}
                        value={provider.intervalMinutes ?? ""}
                        onChange={e => updateProvider(provider, { intervalMinutes: e.target.value ? Number(e.target.value) : null })}
                        style={{ background: "var(--input-bg)", color: "var(--text-primary)" }}
                      >
                        <option value="">Automatic (min {provider.minimumIntervalMinutes} min)</option>
                        {[15, 30, 60, 120, 360, 720, 1440].filter(minutes => minutes >= provider.minimumIntervalMinutes).map(minutes =>
                          <option key={minutes} value={minutes}>{minutes} min</option>
                        )}
                      </select>
                    </td>
                    <td>{data?.sourceTotals?.[provider.id] ?? 0}</td>
                    <td>{log?.createdAt ? new Date(log.createdAt).toLocaleString() : "Never"}</td>
                    <td>{log?.fetched ?? "—"}</td>
                    <td>{log?.status || "—"}</td>
                    <td>{provider.queue?.processing || 0} processing · {provider.queue?.queued || 0} queued · {provider.queue?.failed || 0} failed</td>
                    <td>{log?.errors?.join("; ") || "—"}</td>
                    <td><button type="button" className="cs-admin-btn-secondary"
                      disabled={busy || !provider.enabled || !provider.configured}
                      aria-label={`Sync ${provider.name} now`}
                      onClick={() => runAction("fetch-now", provider)}>Sync Now</button>{" "}
                      <button type="button" className="cs-admin-btn-secondary" disabled={busy || !provider.configured}
                        aria-label={`Check ${provider.name} feed`} onClick={() => runAction("probe",provider)}>Check Feed</button>
                    </td>
                  </tr>
                );
              })}
              {!data?.providers?.length && (
                <tr>
                  <td colSpan={10} style={{ textAlign: "center", padding: 20 }}>
                    {error ? "Connect Supabase and apply the job sync migrations to view sync status." : "Loading providers…"}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="cs-admin-card">
        <h2>Official Job Sources</h2>
        <div className="cs-admin-table-wrap" role="region" aria-label="Official job sources" tabIndex={0}>
          <table className="cs-admin-table">
            <thead><tr><th>Source</th><th>Region or sector</th><th>Integration</th></tr></thead>
            <tbody>{PORTAL_DIRECTORY.flatMap(({ group, links }) => links.map(source => {
              const adapter = data?.providers?.find(provider => provider.id === source.provider);
              return <tr key={source.name}>
                <td><a href={source.url} target="_blank" rel="noreferrer">{source.name}</a></td>
                <td>{group}</td>
                <td>{source.authorizationRequired ? "Requires Authorization · External Link" :
                  !source.provider ? "External Link Only" :
                  !adapter ? "Adapter status unavailable" : !adapter.enabled ? "Disabled" :
                  !adapter.configured ? "Requires API Key or Authorization" :
                  adapter.lastResult?.status === "failed" ? "Latest Sync Failed" :
                  adapter.lastResult?.status === "success" && adapter.lastResult.fetched > 0 ? "Jobs Received in Latest Sync" :
                  "Configured · No Recent Jobs Verified"}</td>
              </tr>;
            }))}</tbody>
          </table>
        </div>
      </section>

      <section className="cs-admin-card">
        <h2>Synchronization History</h2>
        <div className="cs-admin-table-wrap" role="region" aria-label="Synchronization history" tabIndex={0}>
          <table className="cs-admin-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Provider</th>
                <th>Fetched</th>
                <th>Inserted</th>
                <th>Updated</th>
                <th>Failed</th>
                <th>Duration</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {(data?.logs || []).slice(0, 20).map((log) => (
                <tr key={log.id}>
                  <td>{new Date(log.createdAt).toLocaleString()}</td>
                  <td>{log.provider}</td>
                  <td>{log.fetched ?? 0}</td>
                  <td>{log.inserted ?? 0}</td>
                  <td>{log.updated ?? 0}</td>
                  <td>{log.failed ?? 0}</td>
                  <td>{log.durationMs != null ? `${Math.round(log.durationMs)}ms` : "—"}</td>
                  <td>{log.status || "—"}</td>
                </tr>
              ))}
              {!data?.logs?.length && (
                <tr><td colSpan={9} style={{ textAlign: "center", padding: 16 }}>No synchronization runs recorded yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
