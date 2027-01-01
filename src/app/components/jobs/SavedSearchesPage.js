"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

function filtersToQuery(filters = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  return params.toString();
}

export default function SavedSearchesPage() {
  const [searches, setSearches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSearches = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/job-alerts", { cache: "no-store" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Unable to load saved searches.");
      setSearches(payload.searches || []);
      setError("");
    } catch (loadError) {
      setError(loadError.message || "Unable to load saved searches.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void loadSearches();
    });
    return () => { cancelled = true; };
  }, [loadSearches]);

  async function updateSearch(id, changes) {
    try {
      const response = await fetch(`/api/job-alerts/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(changes),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Unable to update this alert.");
      setSearches((current) => current.map((search) => search.id === id ? payload.search : search));
    } catch (updateError) {
      setError(updateError.message || "Unable to update this alert.");
    }
  }

  async function removeSearch(id) {
    try {
      const response = await fetch(`/api/job-alerts/${encodeURIComponent(id)}`, { method: "DELETE" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Unable to delete this search.");
      setSearches((current) => current.filter((search) => search.id !== id));
    } catch (removeError) {
      setError(removeError.message || "Unable to delete this search.");
    }
  }

  return (
    <main className="cs-page" style={{ maxWidth: 1100, margin: "0 auto", padding: "24px 20px" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", marginBottom: 18 }}>
        <div><p className="cs-eyebrow">JOB ALERTS</p><h1>Saved Searches</h1><p>Reopen a saved search or manage your email digests.</p></div>
        <Link className="cs-secondary-button" href="/candidate/jobs">Search Jobs</Link>
      </header>
      {error && <p role="alert" className="cs-panel" style={{ borderColor: "var(--border-subtle)" }}>{error}</p>}
      {loading ? <p>Loading saved searches…</p> : searches.length === 0 ? (
        <section className="cs-panel"><h2>No saved searches yet</h2><p>Save your filters from Job Finder.</p><Link className="cs-primary-button" href="/candidate/jobs">Find Jobs</Link></section>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {searches.map((search) => {
            const query = filtersToQuery(search.filters);
            return (
              <article key={search.id} className="cs-panel" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", gap: 16, alignItems: "center" }}>
                <div>
                  <h2 style={{ marginTop: 0, marginBottom: 6 }}>{search.name}</h2>
                  <p style={{ color: "var(--text-secondary)", margin: 0 }}>{Object.entries(search.filters || {}).map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(", ") : value}`).join(" · ") || "All jobs"}</p>
                  <Link href={`${search.search_mode==="candidate" ? "/candidate/jobs" : "/jobs"}${query ? `?${query}` : ""}`}>Open matching jobs</Link>
                </div>
                <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                  {search.search_mode!=="candidate" && <><label style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <span>Digest</span>
                    <select aria-label={`Digest frequency for ${search.name}`} value={search.frequency} onChange={(event) => updateSearch(search.id, { frequency: event.target.value })}>
                      <option value="daily">Daily</option><option value="weekly">Weekly</option>
                    </select>
                  </label>
                  <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <input type="checkbox" checked={search.enabled} onChange={(event) => updateSearch(search.id, { enabled: event.target.checked })} />
                    <span>Email alerts</span>
                  </label></>}
                  <button type="button" className="cs-secondary-button" onClick={() => removeSearch(search.id)}>Delete</button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
