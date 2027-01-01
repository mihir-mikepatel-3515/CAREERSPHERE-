"use client";

import { useCallback, useEffect, useState } from "react";

const FILTERS = [
  { id: "all", label: "All Verified", query: "verified=true&limit=12" },
  { id: "india", label: "India", query: "country=India&verified=true&limit=12" },
  { id: "remote", label: "Remote", query: "remote=true&verified=true&limit=12" },
  { id: "fresh", label: "Fresh (≤30d)", query: "fresh=true&verified=true&limit=12" },
];

export default function V4LiveFeedBanner() {
  const [filterId, setFilterId] = useState("india");
  const [feed, setFeed] = useState(null);
  const [live, setLive] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const fetchFeed = useCallback(async (id, signal) => {
    const selected = FILTERS.find(f => f.id === id) || FILTERS[0];
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/job-board/v4?${selected.query}`, { cache: "no-store", signal });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
      if (!signal?.aborted) setFeed(data);
    } catch (issue) {
      if (!signal?.aborted) setError(issue.message || "Live V4 feed unavailable.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/job-board/v4?${(FILTERS.find(f => f.id === filterId) || FILTERS[0]).query}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async res => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
        if (!controller.signal.aborted) setFeed(data);
      })
      .catch(issue => {
        if (!controller.signal.aborted) setError(issue.message || "Live V4 feed unavailable.");
      });
    return () => controller.abort();
  }, [filterId]);

  useEffect(() => {
    if (typeof EventSource === "undefined") return undefined;
    const es = new EventSource("/api/job-board/live");
    const onUpdate = event => {
      try {
        const next = JSON.parse(event.data);
        setLive(prev => {
          const changed = prev && (prev.tempStoreCount !== next.tempStoreCount || prev.lastHeartbeat !== next.lastHeartbeat);
          if (changed) void fetchFeed(filterId);
          return next;
        });
      } catch { /* ignore malformed event */ }
    };
    es.addEventListener("job-index-update", onUpdate);
    return () => {
      es.removeEventListener("job-index-update", onUpdate);
      es.close();
    };
  }, [fetchFeed, filterId]);

  const statusText = live?.liveDiscoveryActive
    ? `Live V4 · ${live.operationalProviders} active providers · ${live.tempStoreCount.toLocaleString()} indexed`
    : feed?.liveDiscovery?.active
      ? `Live V4 · ${feed.liveDiscovery.operationalProviders} active providers · ${feed.liveDiscovery.tempStoreCount.toLocaleString()} indexed`
      : "Live V4 temporary search index";

  return (
    <section
      aria-label="Live V4 Verified Discovery Feed"
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-subtle)",
        borderRadius: 12,
        padding: 16,
        marginBottom: 16,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 16, color: "var(--text-primary)" }}>
            Live Verified Jobs (V4 Temporary Index)
          </h2>
          <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "var(--text-secondary)" }}>
            {statusText}
            {live?.lastHeartbeat && ` · Updated ${new Date(live.lastHeartbeat).toLocaleTimeString()}`}
          </p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
          {FILTERS.map(f => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterId(f.id)}
              className={filterId === f.id ? "cs-primary-button" : "cs-secondary-button"}
              style={{ padding: "5px 11px", fontSize: 12.5 }}
            >
              {f.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void fetchFeed(filterId)}
            disabled={loading}
            className="cs-secondary-button"
            style={{ padding: "5px 11px", fontSize: 12.5 }}
          >
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </div>

      {error && <p role="alert" style={{ color: "var(--text-secondary)", fontSize: 13 }}>{error}</p>}
      {!error && feed && feed.jobs.length === 0 && (
        <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)" }}>
          No verified V4 vacancies match this filter yet.
        </p>
      )}
      {!error && feed && feed.jobs.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 260px), 1fr))", gap: 10 }}>
          {feed.jobs.map(job => (
            <article
              key={job.id}
              style={{
                border: "1px solid var(--border-subtle)",
                borderRadius: 10,
                padding: 12,
                background: "var(--bg-app)",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: 14, color: "var(--text-primary)" }}>{job.title}</h3>
                <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "var(--text-secondary)" }}>
                  {job.company} · {[job.city, job.country].filter(Boolean).join(", ") || (job.remote ? "Remote" : "Location unlisted")}
                </p>
                <p style={{ margin: "4px 0 0", fontSize: 11.5, color: "var(--text-secondary)" }}>
                  Verified ({job.verificationStatus}) · {job.postedAt ? new Date(job.postedAt).toLocaleDateString() : "Date unlisted"}
                </p>
              </div>
              {job.applyUrl && (
                <a
                  href={job.applyUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="cs-secondary-button"
                  style={{ alignSelf: "flex-start", padding: "4px 10px", fontSize: 12 }}
                >
                  Official Posting
                </a>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
