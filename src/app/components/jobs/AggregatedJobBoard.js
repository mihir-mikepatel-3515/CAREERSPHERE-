"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bookmark, MapPin, BriefcaseBusiness, Clock3, ExternalLink } from "lucide-react";
import { getCurrentMember } from "@/lib/memberAuth";
import { getApplications, getSavedJobs, toggleSavedJob } from "@/lib/storage";

const filters = [
  "q",
  "location",
  "remote",
  "jobType",
  "category",
  "source",
  "days",
  "salaryMin",
  "salaryMax",
  "skills",
  "sort",
];

const labels = {
  q: "Search title, company or skills",
  location: "Location",
  remote: "Work mode",
  jobType: "Job type",
  category: "Category",
  source: "Source",
  days: "Date posted (days)",
  salaryMin: "Minimum salary",
  salaryMax: "Maximum salary",
  skills: "Skills (comma separated)",
  sort: "Sort by",
};

function formatRelativeDate(value) {
  if (!value) return "Recently posted";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const diffDays = Math.max(0, Math.floor((Date.now() - date.getTime()) / 86400000));
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "1 day ago";
  if (diffDays < 30) return `${diffDays} days ago`;
  const months = Math.floor(diffDays / 30);
  return months === 1 ? "1 month ago" : `${months} months ago`;
}

function buildQueryFromSearch(searchParams) {
  return Object.fromEntries(
    filters.map((key) => [key, searchParams.get(key) || (key === "sort" ? "newest" : "")])
  );
}

export default function AggregatedJobBoard({ basePath = "/jobs" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();

  const [values, setValues] = useState(() => buildQueryFromSearch(searchParams));
  const [data, setData] = useState({ jobs: [], total: 0, pages: 0, page: 1, mode: "database" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState([]);
  const [appliedIds, setAppliedIds] = useState([]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setValues(buildQueryFromSearch(new URLSearchParams(queryString)));
      setLoading(true);
      setError("");
    });

    fetch(`/api/job-board${queryString ? `?${queryString}` : ""}`, { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message);
        if (!cancelled) {
          setData(payload);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || "Could not load jobs.");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [queryString]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setSaved(getSavedJobs().map((job) => String(job.id)));
      const localApplied = getApplications().map((a) => String(a.jobId));
      setAppliedIds(localApplied);
    });

    fetch("/api/jobs/applications", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => {
        if (!cancelled && payload?.success && Array.isArray(payload.applications)) {
          const remoteIds = payload.applications.map((item) => String(item.jobId));
          setAppliedIds((prev) => Array.from(new Set([...prev, ...remoteIds])));
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  function submit(event) {
    event.preventDefault();
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(values)) {
      if (value) params.set(key, value);
    }
    params.set("page", "1");
    router.push(`${basePath}?${params.toString()}`);
  }

  function resetFilters() {
    setValues(Object.fromEntries(filters.map((key) => [key, key === "sort" ? "newest" : ""])));
    router.push(basePath);
  }

  function pageTo(targetPage) {
    const params = new URLSearchParams(queryString);
    params.set("page", String(targetPage));
    router.push(`${basePath}?${params.toString()}`);
  }

  function save(job) {
    const id = String(job._id || job.id);
    if (!getCurrentMember()) {
      router.push(`/login?next=${encodeURIComponent(`${basePath}/${id}`)}`);
      return;
    }
    const result = toggleSavedJob({ ...job, id });
    setSaved((current) =>
      result.saved ? [...current, id] : current.filter((item) => item !== id)
    );
  }

  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const jobRows = useMemo(() => data.jobs || [], [data.jobs]);

  return (
    <div className="cs-page" style={{ maxWidth: 1260, margin: "0 auto", padding: "24px 20px" }}>
      <header style={{ marginBottom: 18 }}>
        <p className="cs-eyebrow">CAREER OPPORTUNITIES</p>
        <h1>Find Jobs</h1>
        <p>
          Browse verified opportunities across aggregated global &amp; India providers
          {data.mode === "sample" ? " (showing starter catalog while MONGODB_URI is not configured)" : ""}.
        </p>
      </header>

      <form
        onSubmit={submit}
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
          gap: 12,
          padding: 18,
          border: "1px solid var(--border-subtle)",
          borderRadius: 16,
          background: "var(--bg-surface)",
        }}
      >
        {filters.map((key) => (
          <label key={key} style={{ display: "grid", gap: 6, fontSize: 12.5, fontWeight: 600 }}>
            {labels[key]}
            {key === "remote" ? (
              <select
                value={values[key]}
                onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
              >
                <option value="">Any</option>
                <option value="true">Remote</option>
                <option value="false">On-site / hybrid</option>
              </select>
            ) : key === "jobType" ? (
              <select
                value={values[key]}
                onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
              >
                <option value="">Any type</option>
                {["full-time", "part-time", "contract", "freelance", "internship"].map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            ) : key === "sort" ? (
              <select
                value={values[key]}
                onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
              >
                <option value="newest">Newest</option>
                <option value="relevance">Relevance</option>
                <option value="salary">Salary</option>
              </select>
            ) : (
              <input
                value={values[key]}
                onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
                placeholder={key === "days" ? "e.g. 7, 30" : "Any"}
                type={key === "days" || key === "salaryMin" || key === "salaryMax" ? "number" : "search"}
              />
            )}
          </label>
        ))}

        <div style={{ display: "flex", gap: 8, alignItems: "end" }}>
          <button className="cs-primary-button" type="submit" style={{ flex: 1 }}>
            Search jobs
          </button>
          <button type="button" className="cs-secondary-button" onClick={resetFilters}>
            Reset
          </button>
        </div>
      </form>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "20px 0 12px" }}>
        <strong>{Number(data.total || 0).toLocaleString()} jobs found</strong>
        <span style={{ fontSize: 13 }}>
          Page {page} of {Math.max(1, data.pages || 1)}
        </span>
      </div>

      {error && (
        <section className="cs-panel" role="alert" style={{ borderColor: "#fecaca", color: "#b91c1c" }}>
          {error}
        </section>
      )}

      {loading ? (
        <div aria-label="Loading jobs" style={{ display: "grid", gap: 12 }}>
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="cs-panel cs-skeleton-shimmer" style={{ height: 144 }} />
          ))}
        </div>
      ) : jobRows.length === 0 ? (
        <section className="cs-panel">
          <h2>No matching jobs found</h2>
          <p style={{ marginTop: 6 }}>
            Try broadening your search filters or run an Admin Job Sync from <code>/admin/jobs/sync</code>.
          </p>
        </section>
      ) : (
        <div style={{ display: "grid", gap: 14 }}>
          {jobRows.map((job) => {
            const jobId = String(job._id || job.id);
            const isApplied = appliedIds.includes(jobId);
            const isSaved = saved.includes(jobId);
            return (
              <article key={jobId} className="cs-panel" style={{ padding: 20 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 14 }}>
                  <div style={{ display: "flex", gap: 14, alignItems: "flex-start", minWidth: 0 }}>
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 11,
                        background: "var(--bg-surface-muted)",
                        border: "1px solid var(--border-subtle)",
                        display: "grid",
                        placeItems: "center",
                        overflow: "hidden",
                        flexShrink: 0,
                        fontWeight: 800,
                        color: "var(--accent-primary)",
                      }}
                    >
                      {job.companyLogo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={job.companyLogo}
                          alt={`${job.company} logo`}
                          style={{ width: "100%", height: "100%", objectFit: "cover" }}
                        />
                      ) : (
                        String(job.company || "C").charAt(0).toUpperCase()
                      )}
                    </div>

                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <h2 style={{ margin: 0, fontSize: 18 }}>
                          <Link href={`${basePath}/${jobId}`} style={{ textDecoration: "none", color: "inherit" }}>
                            {job.title}
                          </Link>
                        </h2>
                        {isApplied && <span className="cs-admin-badge is-green">Applied</span>}
                      </div>
                      <strong style={{ display: "block", marginTop: 2, fontSize: 13.5 }}>{job.company}</strong>
                    </div>
                  </div>

                  <button
                    aria-label={isSaved ? "Remove saved job" : "Save job"}
                    type="button"
                    className="cs-secondary-button"
                    onClick={() => save(job)}
                  >
                    <Bookmark size={16} fill={isSaved ? "currentColor" : "none"} />
                  </button>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 12, fontSize: 13, color: "var(--text-secondary)" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                    <MapPin size={14} /> {job.location}{job.country ? ` · ${job.country}` : ""}
                  </span>
                  {job.remote && <span className="cs-admin-badge">Remote</span>}
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                    <BriefcaseBusiness size={14} /> {job.jobType}
                  </span>
                  {(job.salaryMin || job.salaryMax || job.salary) && (
                    <span>
                      {job.salary || `${job.currency || ""} ${job.salaryMin ?? ""} – ${job.salaryMax ?? ""}`.trim()}
                    </span>
                  )}
                </div>

                {job.description && (
                  <p style={{ marginTop: 10, fontSize: 13.5 }}>
                    {job.description.slice(0, 260)}
                    {job.description.length > 260 ? "…" : ""}
                  </p>
                )}

                {Array.isArray(job.skills) && job.skills.length > 0 && (
                  <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginTop: 12 }}>
                    {job.skills.slice(0, 8).map((skill) => (
                      <span key={skill} className="cs-admin-badge">
                        {skill}
                      </span>
                    ))}
                  </div>
                )}

                <footer style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginTop: 16 }}>
                  <small style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--text-muted)" }}>
                    <Clock3 size={13} /> {formatRelativeDate(job.postedAt)} · via {job.sourceName || job.source || "CareerSphere"}
                  </small>
                  <div style={{ display: "flex", gap: 10 }}>
                    <Link className="cs-secondary-button" href={`${basePath}/${jobId}`}>
                      View Details
                    </Link>
                    <Link className="cs-primary-button" href={`${basePath}/${jobId}?apply=1`}>
                      {isApplied ? "Applied ✓" : "Apply"} <ExternalLink size={14} />
                    </Link>
                  </div>
                </footer>
              </article>
            );
          })}
        </div>
      )}

      <nav aria-label="Job result pages" style={{ display: "flex", justifyContent: "center", gap: 12, padding: 22 }}>
        <button className="cs-secondary-button" disabled={page <= 1 || loading} onClick={() => pageTo(page - 1)}>
          Previous
        </button>
        <button
          className="cs-secondary-button"
          disabled={page >= (data.pages || 1) || loading}
          onClick={() => pageTo(page + 1)}
        >
          Next
        </button>
      </nav>
    </div>
  );
}
