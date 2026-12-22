"use client";

import listing from "./ListingGrid.module.css";
import JobAutocompleteInput from "./JobAutocompleteInput";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bookmark, MapPin, BriefcaseBusiness, Clock3, ExternalLink } from "lucide-react";
import { getCurrentMember } from "@/lib/memberAuth";
import { getApplications, getSavedJobs, toggleSavedJob } from "@/lib/storage";
import { migrateLegacyCandidateData } from "@/lib/jobs/migrateLegacyCandidateData";
import { getProfileData } from "@/lib/profileManager";
import { computeJobMatchScore } from "@/lib/jobs/match-score.mjs";
import { buildExternalPortalLinks } from "@/lib/jobs/external-links.mjs";

function LiveMarkets({ query, location, basePath }) {
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  async function search(country, cursor = "") {
    if (busy) return;
    setBusy(true);
    try {
      const params = new URLSearchParams({ country, q: query, location: country === "in" ? location : "", cursor });
      const response = await fetch("/api/jobs?" + params, { signal: AbortSignal.timeout(20000) });
      const payload = await response.json();
      if (!response.ok || !Array.isArray(payload.jobs)) throw new Error();
      setResult({ ...payload, country });
    } catch {
      setResult({ error: "Live feeds are unavailable. Please retry in a moment." });
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="cs-job-portals" aria-label="Live market search">
      <h2>Search live feeds</h2>
      <p>Use your keywords and Indian location above, or search worldwide remote roles by keyword. Other board filters apply only to indexed jobs.</p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" className="cs-secondary-button" disabled={busy} onClick={() => search("in")}>India</button>
        <button type="button" className="cs-secondary-button" disabled={busy} onClick={() => search("worldwide")}>Worldwide remote</button>
      </div>
      <p role="status">{busy ? "Searching live feeds…" : result?.error || (result ? result.jobs.length + " results on this page" + (result.partial ? " · Some feeds unavailable" : "") : "")}</p>
      <div className="cs-job-portals-grid">
        {result?.jobs?.map(job => (
          <Link key={job.id} className="cs-job-portal-card" href={basePath + "/" + encodeURIComponent(job.id)}>
            <strong>{job.title}</strong>
            <span>{job.company} · {job.location} · {job.provider}</span>
          </Link>
        ))}
      </div>
      {result?.cursor && <button type="button" className="cs-secondary-button" disabled={busy} onClick={() => search(result.country, result.cursor)}>Next live results</button>}
    </section>
  );
}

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
    filters.map((key) => [key, searchParams.get(key) || (key === "sort" ? "relevance" : "")])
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
  const [applicationStatusByJob, setApplicationStatusByJob] = useState({});
  const [profile, setProfile] = useState(null);
  const [activeTab, setActiveTab] = useState("all");
  const [savedSearchMessage, setSavedSearchMessage] = useState("");

  useEffect(() => {
    function refreshProfile() {
      setProfile(getCurrentMember() ? getProfileData() : null);
    }
    refreshProfile();
    window.addEventListener("careersphere-auth-updated", refreshProfile);
    window.addEventListener("careersphere-profile-updated", refreshProfile);
    return () => {
      window.removeEventListener("careersphere-auth-updated", refreshProfile);
      window.removeEventListener("careersphere-profile-updated", refreshProfile);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setValues(buildQueryFromSearch(new URLSearchParams(queryString)));
      setLoading(true);
      setError("");
    });

    const controller = new AbortController();
    fetch(`/api/job-board${queryString ? `?${queryString}` : ""}`, { cache: "no-store", signal: controller.signal })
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
          setData({ jobs: [], total: 0, pages: 0 });
          setError(err.message || "Could not load jobs.");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [queryString]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setSaved(getSavedJobs().map((job) => String(job.id)));
      const localApplications = getApplications();
      setApplicationStatusByJob(Object.fromEntries(
        localApplications.map((application) => [String(application.jobId), String(application.status || "applied").toLowerCase()])
      ));
    });

    const member = getCurrentMember();
    if (member?.id) {
      migrateLegacyCandidateData(member.id).catch(() => {}).then(() =>
        fetch("/api/jobs/activity", {cache:"no-store"})
      ).then(response => response.ok ? response.json() : null).then(activity => {
        if (!activity || cancelled) return;
        const {applications, jobs} = activity;
        if (Array.isArray(applications)) {
          setApplicationStatusByJob((previous) => ({
            ...previous,
            ...Object.fromEntries(applications.map((item) => [
              String(item.jobId),
              String(item.status || "applied").toLowerCase(),
            ])),
          }));
        }
        if (Array.isArray(jobs)) {
          setSaved((prev) => Array.from(new Set([...prev, ...jobs.map((item) => String(item.id))])));
        }
      }).catch(() => {});
    }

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
    if (/^(remote|work from home|wfh)$/i.test(values.location.trim())) {
      params.delete("location");
      params.set("remote","true");
    }
    params.set("page", "1");
    params.delete("cursor");
    params.delete("history");
    router.push(`${basePath}?${params.toString()}`);
  }

  function resetFilters() {
    setValues(Object.fromEntries(filters.map((key) => [key, key === "sort" ? "relevance" : ""])));
    router.push(basePath);
  }

  async function saveCurrentSearch() {
    const member = getCurrentMember();
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(values)) if (value) params.set(key, value);
    if (!member) {
      router.push(`/login?next=${encodeURIComponent(`${basePath}${params.size ? `?${params}` : ""}`)}`);
      return;
    }
    const name = window.prompt("Name this saved search", values.q || values.location || "Career search");
    if (!name?.trim()) return;
    setSavedSearchMessage("");
    try {
      const response = await fetch("/api/job-alerts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          filters: Object.fromEntries(Object.entries(values).filter(([key, value]) => value && key !== "sort")),
          frequency: "weekly",
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Unable to save this search.");
      setSavedSearchMessage("Search saved. Weekly email alerts are on; manage frequency in Saved Searches.");
    } catch (saveError) {
      setSavedSearchMessage(saveError.message || "Unable to save this search.");
    }
  }

  function pageTo(targetPage) {
    const params = new URLSearchParams(queryString);
    const history = (params.get("history") || "").split(",").filter(Boolean);
    if (targetPage > page) {
      if (!data.nextCursor) return;
      history.push(params.get("cursor") || "~");
      params.set("cursor", data.nextCursor);
    } else {
      const previousCursor = history.pop();
      if (previousCursor === "~" || !previousCursor) params.delete("cursor");
      else params.set("cursor", previousCursor);
    }
    params.set("page", String(targetPage));
    if (history.length) params.set("history", history.join(","));
    else params.delete("history");
    router.push(`${basePath}?${params.toString()}`);
  }

  async function save(job) {
    const id = String(job._id || job.id);
    const member = getCurrentMember();
    if (!member) {
      router.push(`/login?next=${encodeURIComponent(`${basePath}/${id}`)}`);
      return;
    }
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
    if (!isUuid) {
      const result = toggleSavedJob({ ...job, id });
      setSaved((current) => result.saved ? [...current, id] : current.filter((item) => item !== id));
      return;
    }
    const isSaved = saved.includes(id);
    try {
      const response = await fetch(isSaved ? `/api/jobs/saved?jobId=${encodeURIComponent(id)}` : "/api/jobs/saved", {
        method: isSaved ? "DELETE" : "POST",
        headers: isSaved ? undefined : { "content-type": "application/json" },
        body: isSaved ? undefined : JSON.stringify({ jobId: id }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Unable to update saved jobs.");
      setSaved((current) => isSaved ? current.filter((item) => item !== id) : [...current, id]);
    } catch (saveError) {
      setError(saveError.message || "Unable to update saved jobs.");
    }
  }

  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const jobRows = useMemo(() => data.jobs || [], [data.jobs]);
  const scoredRows = useMemo(() => jobRows.map((job) => ({
    job,
    matchScore: computeJobMatchScore(job, profile),
  })), [jobRows, profile]);
  const visibleRows = useMemo(() => activeTab === "recommended"
    ? scoredRows.filter((row) => row.matchScore > 0).sort((left, right) => right.matchScore - left.matchScore)
    : scoredRows, [activeTab, scoredRows]);
  const portalLinks = useMemo(
    () => buildExternalPortalLinks({
      query: values.q,
      location: values.location,
      jobType: values.jobType,
    }),
    [values.q, values.location, values.jobType]
  );

  function getJobHref(jobId, apply = false) {
    const currentParams = new URLSearchParams(queryString);
    const params = new URLSearchParams();
    for (const key of filters) {
      if (key === "sort" && currentParams.get(key) === "relevance") continue;
      const value = currentParams.get(key);
      if (value) params.set(key, value);
    }
    if (apply) params.set("apply", "1");
    const suffix = params.size ? `?${params.toString()}` : "";
    return `${basePath}/${encodeURIComponent(jobId)}${suffix}`;
  }

  return (
    <div className="cs-page discovery" style={{ maxWidth: 1260, margin: "0 auto", padding: "24px 20px" }}>
      <header style={{ marginBottom: 18 }}>
        <p className="cs-eyebrow">CAREER OPPORTUNITIES</p>
        <h1>Find Jobs</h1>
        <p>
          Search by role or location, then prepare your documents before applying.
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
        {filters.map((key) => key === "q" || key === "location" ? (
          <div className="discovery-term" key={key}>
            <span>{labels[key]}</span>
            <JobAutocompleteInput type={key === "q" ? "keyword" : "location"} id={"board-" + key}
              name={key} label={labels[key]} placeholder={key === "q" ? "Role, company or skill" : "City, country or remote"}
              value={values[key]} onChange={value => setValues(prev => ({...prev,[key]:value}))}/>
          </div>
        ) : (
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
            ) : key === "source" ? (
              <>
                <input type="search" list="job-sources" placeholder="All sources" value={values.source}
                  onChange={(e) => setValues((previous) => ({ ...previous, source: e.target.value }))} />
                <datalist id="job-sources">
                  <option value="remotejobs">RemoteJobs.org</option>
                  <option value="weworkremotely">We Work Remotely</option>
                  <option value="jobicy">Jobicy</option>
                  <option value="jobtech">Arbetsförmedlingen</option>
                  <option value="himalayas">Himalayas</option>
                  <option value="arbeitnow">Arbeitnow</option>
                  <option value="remoteok">Remote OK</option>
                  <option value="remotive">Remotive</option>
                </datalist>
              </>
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

        <div className="discovery-actions">
          <button className="cs-primary-button" type="submit">
            Search jobs
          </button>
          <button type="button" className="cs-secondary-button" onClick={saveCurrentSearch}>
            Save search + alerts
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

      {savedSearchMessage && <p role="status" style={{ color: "var(--text-secondary)" }}>{savedSearchMessage}</p>}
      <div role="group" aria-label="Job recommendations" style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <button type="button" aria-pressed={activeTab === "all"} className={activeTab === "all" ? "cs-primary-button" : "cs-secondary-button"} onClick={() => setActiveTab("all")}>All Jobs</button>
        <button type="button" aria-pressed={activeTab === "recommended"} className={activeTab === "recommended" ? "cs-primary-button" : "cs-secondary-button"} onClick={() => setActiveTab("recommended")}>Recommended for you</button>
        {getCurrentMember() && <Link className="cs-secondary-button" href="/candidate/saved-searches">Saved Searches & Alerts</Link>}
      </div>

      {error && (
        <section className="cs-panel" role="alert" style={{ borderColor: "#fecaca", color: "#b91c1c" }}>
          {error}
        </section>
      )}

      {loading ? (
        <div aria-label="Loading jobs" className={listing.grid}>
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="cs-panel cs-skeleton-shimmer" style={{ height: 144 }} />
          ))}
        </div>
      ) : error && !jobRows.length ? null : jobRows.length === 0 ? (
        <section className="cs-panel">
          <h2>No matching jobs found</h2>
          <p style={{ marginTop: 6 }}>
            Try a nearby city, remove a filter, or explore remote opportunities.
          </p>
        </section>
      ) : activeTab === "recommended" && !profile ? (
        <section className="cs-panel">
          <h2>Complete your Master Profile for recommendations</h2>
          <p>Job matches use skills and role history you have added to your profile.</p>
          <Link className="cs-primary-button" href="/candidate/profile">Open Master Profile</Link>
        </section>
      ) : activeTab === "recommended" && visibleRows.length === 0 ? (
        <section className="cs-panel"><h2>No profile matches on this page</h2><p>Try another search or add skills and role history to your Master Profile.</p></section>
      ) : (
        <div className={listing.grid}>
          {visibleRows.map(({ job, matchScore }) => {
            const jobId = String(job._id || job.id);
            const applicationStatus = applicationStatusByJob[jobId];
            const isStarted = applicationStatus === "started";
            const isApplied = Boolean(applicationStatus && !isStarted);
            const isSaved = saved.includes(jobId);
            return (
              <article key={jobId} className={`cs-panel ${listing.card}`}>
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
                          <Link href={getJobHref(jobId)} style={{ textDecoration: "none", color: "inherit" }}>
                            {job.title}
                          </Link>
                        </h2>
                        {isStarted && <span className="cs-admin-badge">Application started</span>}
                        {isApplied && <span className="cs-admin-badge is-green">{applicationStatus}</span>}
                        {matchScore !== null && <span className="cs-admin-badge">{matchScore}% match</span>}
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

                <footer>
                  <small>
                    <Clock3 size={13} /> {formatRelativeDate(job.postedAt)} · via{" "}
                    {job.source === "remotejobs" ? <a href="https://remotejobs.org" target="_blank" rel="noopener noreferrer">RemoteJobs.org</a> : job.source === "himalayas" ? <a href="https://himalayas.app" target="_blank" rel="noopener noreferrer">Himalayas</a> : job.sourceName || job.source || "CareerSphere"}
                    {/^https?:\/\//i.test(job.sourceUrl || "") && (
                      <a href={job.sourceUrl} target="_blank" rel="noopener noreferrer"
                        aria-label={`Original listing for ${job.title} at ${job.company} (opens in new tab)`}>
                        Original listing <ExternalLink size={12} />
                      </a>
                    )}
                  </small>
                  <div>
                    <Link className="cs-secondary-button" href={getJobHref(jobId)}>
                      View Details
                    </Link>
                    <Link className="cs-primary-button" href={applicationStatus ? "/candidate/applications" : getJobHref(jobId, true)}>
                      {isStarted ? "Continue tracking" : isApplied ? "View application" : "Prepare application"} <ExternalLink size={14} />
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
          disabled={!data.hasMore || loading}
          onClick={() => pageTo(page + 1)}
        >
          Next
        </button>
      </nav>
      <LiveMarkets key={JSON.stringify([values.q, values.location])} query={values.q} location={values.location} basePath={basePath} />
      <section className="cs-job-portals" aria-labelledby="cs-job-portals-title">
        <div className="cs-job-portals-heading">
          <div>
            <h2 id="cs-job-portals-title">Explore external job portals</h2>
            <p>These links open portal searches, not individual CareerSphere job listings.</p>
          </div>
        </div>
        <div className="cs-job-portals-grid">
          {portalLinks.map((portal) => (
            <a
              key={portal.id}
              className="cs-job-portal-card"
              href={portal.href}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="cs-job-portal-card-title">
                <strong>{portal.name}</strong>
                <ExternalLink size={14} aria-hidden="true" />
              </span>
              <span>{portal.description}</span>
              <small>{portal.limitation}</small>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
