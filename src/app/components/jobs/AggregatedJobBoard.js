"use client";

import { cacheJobForSession } from "@/lib/sanitizeText";
import listing from "./ListingGrid.module.css";
import JobAutocompleteInput from "./JobAutocompleteInput";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bookmark, MapPin, BriefcaseBusiness, Clock3, ExternalLink, Navigation, SlidersHorizontal } from "lucide-react";
import { getCurrentMember } from "@/lib/memberAuth";
import { getApplications, getSavedJobs, toggleSavedJob } from "@/lib/storage";
import { migrateLegacyCandidateData } from "@/lib/jobs/migrateLegacyCandidateData";
import { getProfileData } from "@/lib/profileManager";
import { computeJobMatchScore } from "@/lib/jobs/match-score.mjs";
import { buildExternalPortalLinks, getSafeHttpUrl } from "@/lib/jobs/external-links.mjs";
import { GUJARAT_LOCATIONS, findLocationMatch } from "@/lib/jobs/gujarat-locations.mjs";
import {
  classifyJobGeoTier,
  computeJobDistanceKm,
  detectWorkMode,
  rankScoredJobs,
} from "@/lib/jobs/location-priority.mjs";

const LOCATION_STORAGE_KEY = "careersphere_job_location_v1";

function readStoredLocation() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LOCATION_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeStoredLocation(value) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function profileFallbackLocation(profile) {
  const info = profile?.personalInfo || {};
  const raw = [info.city, info.location, info.country].filter(Boolean).join(", ");
  if (!raw) return null;
  const matched = findLocationMatch(raw);
  return {
    city: info.city || matched?.city || "",
    district: matched?.district || "",
    state: matched?.state || "",
    country: info.country || matched?.country || "",
    lat: matched?.lat ?? null,
    lon: matched?.lon ?? null,
    source: "profile",
    displayLabel: raw,
  };
}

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
      <p role="status">{busy ? "Searching live feeds…" : result?.error || (result ? result.partial ? "Some feeds unavailable" : "" : "")}</p>
      <div className="cs-job-portals-grid">
        {result?.jobs?.map((job) => (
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
  "radiusKm",
  "workMode",
  "jobType",
  "experienceLevel",
  "category",
  "skills",
  "days",
  "salaryMin",
  "salaryMax",
  "sector",
  "source",
  "sort",
];

const labels = {
  q: "Search title, company or skills",
  location: "City, district, state or country",
  radiusKm: "Distance",
  workMode: "Work mode",
  jobType: "Job type",
  experienceLevel: "Experience level",
  category: "Industry / Category",
  skills: "Skills (comma separated)",
  days: "Date posted",
  salaryMin: "Minimum salary",
  salaryMax: "Maximum salary",
  sector: "Sector",
  source: "Source",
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
  const [data, setData] = useState({ jobs: [], page: 1, mode: "database" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState([]);
  const [applicationStatusByJob, setApplicationStatusByJob] = useState({});
  const [profile, setProfile] = useState(null);
  const [activeTab, setActiveTab] = useState(() => (searchParams.get("view") === "recommended" ? "recommended" : "all"));
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  const [userLocation, setUserLocation] = useState(null);
  const [locationPromptOpen, setLocationPromptOpen] = useState(false);
  const [changeLocationOpen, setChangeLocationOpen] = useState(false);
  const [locationBusy, setLocationBusy] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [manualCity, setManualCity] = useState("");
  const [manualState, setManualState] = useState("Gujarat");

  useEffect(() => {
    function refreshProfile() {
      const nextProfile = getCurrentMember() ? getProfileData() : null;
      setProfile(nextProfile);
      const stored = readStoredLocation();
      if (stored) {
        if (!stored.dismissed) setUserLocation(stored);
        else setUserLocation(profileFallbackLocation(nextProfile));
      } else {
        setLocationPromptOpen(true);
        setUserLocation(profileFallbackLocation(nextProfile));
      }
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

    const apiParams = new URLSearchParams(queryString);
    if (userLocation?.city) apiParams.set("userCity", userLocation.city);
    if (userLocation?.district) apiParams.set("userDistrict", userLocation.district);
    if (userLocation?.state) apiParams.set("userState", userLocation.state);

    const controller = new AbortController();
    fetch(`/api/job-board${apiParams.toString() ? `?${apiParams.toString()}` : ""}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message);
        if (!cancelled) {
          setData(payload);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled && err?.name !== "AbortError") {
          setData({ jobs: [], page: 1 });
          setError(err.message || "Could not load jobs.");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [queryString, userLocation?.city, userLocation?.district, userLocation?.state]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setSaved(getSavedJobs().map((job) => String(job.id)));
      const localApplications = getApplications();
      setApplicationStatusByJob(
        Object.fromEntries(
          localApplications.map((application) => [
            String(application.jobId),
            String(application.status || "applied").toLowerCase(),
          ])
        )
      );
    });

    const member = getCurrentMember();
    if (member?.id) {
      migrateLegacyCandidateData(member.id)
        .catch(() => {})
        .then(() => fetch("/api/jobs/activity", { cache: "no-store" }))
        .then((response) => (response.ok ? response.json() : null))
        .then((activity) => {
          if (!activity || cancelled) return;
          const { applications, jobs } = activity;
          if (Array.isArray(applications)) {
            setApplicationStatusByJob((previous) => ({
              ...previous,
              ...Object.fromEntries(
                applications.map((item) => [String(item.jobId), String(item.status || "applied").toLowerCase()])
              ),
            }));
          }
          if (Array.isArray(jobs)) {
            setSaved((prev) => Array.from(new Set([...prev, ...jobs.map((item) => String(item.id))])));
          }
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, []);

  function requestBrowserLocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationError("Geolocation is not supported by your browser. Please select your location manually.");
      setChangeLocationOpen(true);
      setLocationPromptOpen(false);
      return;
    }
    setLocationBusy(true);
    setLocationError("");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch(
            `/api/jobs/location?lat=${encodeURIComponent(pos.coords.latitude)}&lon=${encodeURIComponent(pos.coords.longitude)}`,
            { cache: "no-store" }
          );
          const payload = await res.json();
          if (!res.ok || !payload?.location) throw new Error("Unable to detect city from coordinates.");
          const savedLoc = { ...payload.location, source: "geolocation" };
          writeStoredLocation(savedLoc);
          setUserLocation(savedLoc);
          setLocationPromptOpen(false);
          setChangeLocationOpen(false);
        } catch {
          setLocationError("Could not resolve your city automatically. Please select your location manually.");
          setChangeLocationOpen(true);
        } finally {
          setLocationBusy(false);
        }
      },
      () => {
        setLocationBusy(false);
        setLocationError("Location permission was denied. Using your profile or manual location instead.");
        const fallback = profileFallbackLocation(profile);
        writeStoredLocation(fallback || { dismissed: true });
        setUserLocation(fallback);
        setLocationPromptOpen(false);
        setChangeLocationOpen(true);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  }

  function applyManualLocation(cityInput, stateInput = "Gujarat") {
    const matched = findLocationMatch(`${cityInput}, ${stateInput}`);
    const nextLoc = {
      city: matched?.city || cityInput.trim(),
      district: matched?.district || "",
      state: matched?.state || stateInput.trim(),
      country: matched?.country || "India",
      lat: matched?.lat ?? null,
      lon: matched?.lon ?? null,
      source: "manual",
      displayLabel: [matched?.city || cityInput.trim(), matched?.state || stateInput.trim(), matched?.country || "India"]
        .filter(Boolean)
        .join(", "),
    };
    writeStoredLocation(nextLoc);
    setUserLocation(nextLoc);
    setLocationPromptOpen(false);
    setChangeLocationOpen(false);
    setLocationError("");
  }

  function dismissLocationPrompt() {
    const fallback = profileFallbackLocation(profile);
    writeStoredLocation(fallback || { dismissed: true });
    setUserLocation(fallback);
    setLocationPromptOpen(false);
  }

  function submit(event) {
    event.preventDefault();
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(values)) {
      if (value) params.set(key, value);
    }
    if (/^(remote|work from home|wfh)$/i.test(values.location.trim())) {
      params.delete("location");
      params.set("workMode", "remote");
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
      setSaved((current) => (result.saved ? [...current, id] : current.filter((item) => item !== id)));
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
      setSaved((current) => (isSaved ? current.filter((item) => item !== id) : [...current, id]));
    } catch (saveError) {
      setError(saveError.message || "Unable to update saved jobs.");
    }
  }

  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const radiusKm = Number(values.radiusKm) || 50;
  const jobRows = useMemo(() => data.jobs || [], [data.jobs]);
  const scoredRows = useMemo(() => {
    const enriched = jobRows.map((job) => ({
      job,
      matchScore: computeJobMatchScore(job, profile),
      distanceKm: computeJobDistanceKm(job, userLocation),
      geoTier: classifyJobGeoTier(job, userLocation, radiusKm),
      workMode: detectWorkMode(job),
    }));
    return values.sort === "relevance" ? rankScoredJobs(enriched, userLocation, radiusKm) : enriched;
  }, [jobRows, profile, userLocation, radiusKm, values.sort]);

  const visibleRows = useMemo(
    () =>
      activeTab === "recommended"
        ? scoredRows.filter((row) => (row.matchScore ?? 0) > 0).sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0))
        : scoredRows,
    [activeTab, scoredRows]
  );

  const groupedSections = useMemo(() => {
    if (activeTab === "recommended") {
      return [{ id: "recommended", title: "Recommended for You", rows: visibleRows }];
    }
    if (!userLocation && !visibleRows.some((r) => /gujarat/i.test(`${r.job.state} ${r.job.location}`))) {
      return [{ id: "all", title: "Explore More Jobs", rows: visibleRows }];
    }
    const nearYou = visibleRows.filter((r) => r.geoTier === 1);
    const inRegion = visibleRows.filter((r) => r.geoTier === 2 || (r.geoTier === 3 && !/gujarat/i.test(`${r.job.state} ${r.job.location}`)));
    const acrossGujarat = visibleRows.filter((r) => r.geoTier !== 1 && /gujarat/i.test(`${r.job.state} ${r.job.location}`));
    const remote = visibleRows.filter((r) => r.geoTier === 5 && !acrossGujarat.includes(r));
    const used = new Set([...nearYou, ...inRegion, ...acrossGujarat, ...remote]);
    const exploreMore = visibleRows.filter((r) => !used.has(r));

    return [
      { id: "near-you", title: "Jobs Near You", rows: nearYou },
      { id: "in-region", title: "Jobs in Your Region", rows: inRegion },
      { id: "gujarat", title: "Jobs Across Gujarat", rows: acrossGujarat },
      { id: "remote", title: "Remote Opportunities", rows: remote },
      { id: "explore", title: "Explore More Jobs", rows: exploreMore },
    ].filter((sec) => sec.rows.length > 0);
  }, [activeTab, visibleRows, userLocation]);

  const portalLinks = useMemo(
    () =>
      buildExternalPortalLinks({
        query: values.q,
        location: values.location || userLocation?.city || "",
        jobType: values.jobType,
      }),
    [values.q, values.location, values.jobType, userLocation?.city]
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

  function renderJobCard({ job, matchScore, distanceKm, workMode }) {
    const jobId = String(job._id || job.id);
    const applicationStatus = applicationStatusByJob[jobId];
    const isStarted = applicationStatus === "started";
    const isApplied = Boolean(applicationStatus && !isStarted);
    const applyUrl = getSafeHttpUrl(job.applyUrl) || getSafeHttpUrl(job.sourceUrl);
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
                <h3 style={{ margin: 0, fontSize: 18 }}>
                  <Link href={getJobHref(jobId)} style={{ textDecoration: "none", color: "inherit" }}>
                    {job.title}
                  </Link>
                </h3>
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
          {distanceKm !== null && (
            <span className="cs-admin-badge">~{distanceKm} km away</span>
          )}
          <span className="cs-admin-badge">
            {workMode === "remote" ? "Remote" : workMode === "hybrid" ? "Hybrid" : "On-site"}
          </span>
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
            {job.source === "remotejobs" ? (
              <a href="https://remotejobs.org" target="_blank" rel="noopener noreferrer">RemoteJobs.org</a>
            ) : job.source === "himalayas" ? (
              <a href="https://himalayas.app" target="_blank" rel="noopener noreferrer">Himalayas</a>
            ) : (
              job.sourceName || job.source || "CareerSphere"
            )}
            {/^https?:\/\//i.test(job.sourceUrl || "") && (
              <a
                href={job.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Original listing for ${job.title} at ${job.company} (opens in new tab)`}
              >
                Original listing <ExternalLink size={12} />
              </a>
            )}
          </small>
          <div>
            {basePath==="/candidate/jobs"&&<Link className="cs-secondary-button"
              onClick={()=>cacheJobForSession({...job,id:jobId})}
              href={"/candidate/resume?review=ats&jobId="+encodeURIComponent(jobId)}>Check ATS match</Link>}
            <Link className="cs-secondary-button" href={getJobHref(jobId)}>
              View Details
            </Link>
            {applyUrl && (
              <Link
                className="cs-primary-button"
                href={`/candidate/jobs/${encodeURIComponent(jobId)}/apply`}
                onClick={() => cacheJobForSession({ ...job, id: jobId })}
              >
                Apply
              </Link>
            )}
          </div>
        </footer>
      </article>
    );
  }

  return (
    <div className="cs-page discovery" style={{ maxWidth: 1540, margin: "0 auto", padding: "24px 20px" }}>
      <header style={{ marginBottom: 18 }}>
        <p className="cs-eyebrow">CAREER OPPORTUNITIES</p>
        <h1>{basePath === "/candidate/jobs" ? "Find your next role" : "Find Jobs"}</h1>
        <p>Search by role or location. Prepare your application before visiting the employer.</p>
      </header>

      {locationPromptOpen && (
        <section
          className="cs-panel"
          aria-label="Location permission request"
          style={{
            marginBottom: 14,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 12,
            borderColor: "var(--accent-primary)",
          }}
        >
          <div style={{ display: "grid", gap: 4 }}>
            <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Navigation size={15} /> Find nearby job opportunities
            </strong>
            <span style={{ fontSize: 13.5, color: "var(--text-secondary)" }}>
              Allow location access to prioritize jobs in your city, district, and state. Your coordinates are never shared with external job boards.
            </span>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="cs-primary-button" disabled={locationBusy} onClick={requestBrowserLocation}>
              {locationBusy ? "Detecting…" : "Use My Current Location"}
            </button>
            <button
              type="button"
              className="cs-secondary-button"
              onClick={() => {
                setLocationPromptOpen(false);
                setChangeLocationOpen(true);
              }}
            >
              Choose Manually
            </button>
            <button type="button" className="cs-secondary-button" onClick={dismissLocationPrompt}>
              Not Now
            </button>
          </div>
        </section>
      )}

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 10,
          marginBottom: 12,
          padding: "10px 14px",
          borderRadius: 12,
          border: "1px solid var(--border-subtle)",
          background: "var(--bg-surface)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 13.5 }}>
          <MapPin size={15} style={{ color: "var(--accent-primary)" }} />
          <strong>Location:</strong>
          <span>
            {userLocation?.displayLabel ||
              [userLocation?.city, userLocation?.district, userLocation?.state, userLocation?.country].filter(Boolean).join(", ") ||
              "All Locations"}
          </span>
          {userLocation?.source === "profile" && (
            <span className="cs-admin-badge">From Master Profile</span>
          )}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className="cs-secondary-button"
            onClick={() => setChangeLocationOpen((prev) => !prev)}
          >
            Change Location
          </button>
          {!locationPromptOpen && (
            <button
              type="button"
              className="cs-secondary-button"
              disabled={locationBusy}
              onClick={requestBrowserLocation}
            >
              <Navigation size={14} /> {locationBusy ? "Detecting…" : "Detect Location"}
            </button>
          )}
        </div>
      </div>

      {locationError && (
        <div className="auth-message is-error" role="alert" style={{ marginBottom: 12 }}>
          {locationError}
        </div>
      )}

      {changeLocationOpen && (
        <section className="cs-panel" aria-label="Change location" style={{ marginBottom: 14, display: "grid", gap: 12 }}>
          <strong style={{ fontSize: 14 }}>Select City, District, or State</strong>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end" }}>
            <label style={{ display: "grid", gap: 4, fontSize: 12.5, fontWeight: 600, minWidth: 200 }}>
              Quick Select (Gujarat)
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) applyManualLocation(e.target.value, "Gujarat");
                }}
              >
                <option value="">Choose a Gujarat city…</option>
                {GUJARAT_LOCATIONS.map((loc) => (
                  <option key={loc.city} value={loc.city}>
                    {loc.city} ({loc.district} District)
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: "grid", gap: 4, fontSize: 12.5, fontWeight: 600 }}>
              City or District
              <input
                type="text"
                placeholder="e.g. Navsari, Surat, Vadodara"
                value={manualCity}
                onChange={(e) => setManualCity(e.target.value)}
              />
            </label>
            <label style={{ display: "grid", gap: 4, fontSize: 12.5, fontWeight: 600 }}>
              State
              <input
                type="text"
                placeholder="e.g. Gujarat"
                value={manualState}
                onChange={(e) => setManualState(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="cs-primary-button"
              disabled={!manualCity.trim() && !manualState.trim()}
              onClick={() => applyManualLocation(manualCity, manualState)}
            >
              Apply Location
            </button>
            <button type="button" className="cs-secondary-button" onClick={() => setChangeLocationOpen(false)}>
              Close
            </button>
          </div>
        </section>
      )}

      <form
        className={basePath === "/candidate/jobs" ? listing.search : undefined}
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
        <div className="discovery-term">
          <span>{labels.q}</span>
          <JobAutocompleteInput
            type="keyword"
            id="board-q"
            name="q"
            label={labels.q}
            placeholder="Role, company or skill"
            value={values.q}
            onChange={(value) => setValues((prev) => ({ ...prev, q: value }))}
          />
        </div>

        <div className="discovery-term">
          <span>{labels.location}</span>
          <JobAutocompleteInput
            type="location"
            id="board-location"
            name="location"
            label={labels.location}
            placeholder="City, district, state or remote"
            value={values.location}
            onChange={(value) => setValues((prev) => ({ ...prev, location: value }))}
          />
        </div>

        <label style={{ display: "grid", gap: 6, fontSize: 12.5, fontWeight: 600 }}>
          {labels.radiusKm}
          <select value={values.radiusKm} onChange={(e) => setValues((v) => ({ ...v, radiusKm: e.target.value }))}>
            <option value="">Any distance</option>
            {[5, 10, 25, 50, 100].map((km) => (
              <option key={km} value={String(km)}>
                Within {km} km
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: "grid", gap: 6, fontSize: 12.5, fontWeight: 600 }}>
          {labels.workMode}
          <select value={values.workMode} onChange={(e) => setValues((v) => ({ ...v, workMode: e.target.value }))}>
            <option value="">Any</option>
            <option value="remote">Remote</option>
            <option value="hybrid">Hybrid</option>
            <option value="on-site">On-site</option>
          </select>
        </label>

        <label style={{ display: "grid", gap: 6, fontSize: 12.5, fontWeight: 600 }}>
          {labels.jobType}
          <select value={values.jobType} onChange={(e) => setValues((v) => ({ ...v, jobType: e.target.value }))}>
            <option value="">Any type</option>
            {["full-time", "part-time", "contract", "freelance", "internship"].map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: "grid", gap: 6, fontSize: 12.5, fontWeight: 600 }}>
          {labels.sort}
          <select value={values.sort} onChange={(e) => setValues((v) => ({ ...v, sort: e.target.value }))}>
            <option value="relevance">Relevance &amp; Location</option>
            <option value="newest">Newest</option>
            <option value="salary">Salary</option>
          </select>
        </label>

        {showMoreFilters && (
          <>
            <label style={{ display: "grid", gap: 6, fontSize: 12.5, fontWeight: 600 }}>
              {labels.experienceLevel}
              <select
                value={values.experienceLevel}
                onChange={(e) => setValues((v) => ({ ...v, experienceLevel: e.target.value }))}
              >
                <option value="">Any level</option>
                <option value="fresher">Fresher / Entry-level</option>
                <option value="diploma-iti">Diploma / ITI / Skilled</option>
                <option value="junior">Junior (1–2 yrs)</option>
                <option value="mid">Mid-level (2–5 yrs)</option>
                <option value="senior">Senior / Lead</option>
              </select>
            </label>

            <label style={{ display: "grid", gap: 6, fontSize: 12.5, fontWeight: 600 }}>
              {labels.sector}
              <select value={values.sector} onChange={(e) => setValues((v) => ({ ...v, sector: e.target.value }))}>
                <option value="">All sectors</option>
                <option value="private">Private Sector</option>
                <option value="government">Government / PSU</option>
              </select>
            </label>

            <label style={{ display: "grid", gap: 6, fontSize: 12.5, fontWeight: 600 }}>
              {labels.days}
              <select value={values.days} onChange={(e) => setValues((v) => ({ ...v, days: e.target.value }))}>
                <option value="">Any time</option>
                <option value="1">Last 24 hours</option>
                <option value="3">Last 3 days</option>
                <option value="7">Last 7 days</option>
                <option value="14">Last 14 days</option>
                <option value="30">Last 30 days</option>
              </select>
            </label>

            <label style={{ display: "grid", gap: 6, fontSize: 12.5, fontWeight: 600 }}>
              {labels.category}
              <input
                type="search"
                placeholder="e.g. Engineering, Manufacturing, IT"
                value={values.category}
                onChange={(e) => setValues((v) => ({ ...v, category: e.target.value }))}
              />
            </label>

            <label style={{ display: "grid", gap: 6, fontSize: 12.5, fontWeight: 600 }}>
              {labels.skills}
              <input
                type="search"
                placeholder="e.g. React, AutoCAD, Tally"
                value={values.skills}
                onChange={(e) => setValues((v) => ({ ...v, skills: e.target.value }))}
              />
            </label>

            <label style={{ display: "grid", gap: 6, fontSize: 12.5, fontWeight: 600 }}>
              {labels.salaryMin}
              <input
                type="number"
                placeholder="Min salary"
                value={values.salaryMin}
                onChange={(e) => setValues((v) => ({ ...v, salaryMin: e.target.value }))}
              />
            </label>

            <label style={{ display: "grid", gap: 6, fontSize: 12.5, fontWeight: 600 }}>
              {labels.salaryMax}
              <input
                type="number"
                placeholder="Max salary"
                value={values.salaryMax}
                onChange={(e) => setValues((v) => ({ ...v, salaryMax: e.target.value }))}
              />
            </label>
          </>
        )}

        <div className="discovery-actions">
          <button className="cs-primary-button" type="submit">
            Search jobs
          </button>
          <button
            type="button"
            className="cs-secondary-button"
            onClick={() => setShowMoreFilters((prev) => !prev)}
          >
            <SlidersHorizontal size={14} /> {showMoreFilters ? "Fewer Filters" : "More Filters"}
          </button>
          <button type="button" className="cs-secondary-button" onClick={resetFilters}>
            Reset
          </button>
        </div>
      </form>

      <div role="group" aria-label="Job recommendations" className={listing.views}>
        <button
          type="button"
          aria-pressed={activeTab === "all"}
          className={activeTab === "all" ? "cs-primary-button" : "cs-secondary-button"}
          onClick={() => setActiveTab("all")}
        >
          All Jobs
        </button>
        <button
          type="button"
          aria-pressed={activeTab === "recommended"}
          className={activeTab === "recommended" ? "cs-primary-button" : "cs-secondary-button"}
          onClick={() => setActiveTab("recommended")}
        >
          Recommended for You
        </button>
        {getCurrentMember() && (
          <Link className="cs-secondary-button" href="/candidate/profile">
            Update profile
          </Link>
        )}
        <small>Page {page}</small>
      </div>

      {error && (
        <section className="cs-panel" role="alert" style={{ borderColor: "#fecaca", color: "#b91c1c" }}>
          {error}
        </section>
      )}

      {loading ? (
        <div aria-label="Loading jobs" className={basePath === "/candidate/jobs" ? listing.finder : listing.grid}>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="cs-panel cs-skeleton-shimmer" style={{ height: 144 }} />
          ))}
        </div>
      ) : error && !jobRows.length ? null : jobRows.length === 0 ? (
        <section className="cs-panel">
          <BriefcaseBusiness size={26} />
          <h2>No matching jobs found</h2>
          <p style={{ marginTop: 6 }}>Try a nearby city, remove a filter, or explore remote opportunities.</p>
          <button className="cs-primary-button" onClick={resetFilters}>
            Clear filters
          </button>
        </section>
      ) : activeTab === "recommended" && !profile ? (
        <section className="cs-panel">
          <h2>Complete your profile for recommendations</h2>
          <p>Job matches use skills and role history you have added to your profile.</p>
          <Link className="cs-primary-button" href="/candidate/profile">
            Open profile
          </Link>
        </section>
      ) : activeTab === "recommended" && visibleRows.length === 0 ? (
        <section className="cs-panel">
          <h2>No profile matches on this page</h2>
          <p>Add your skills and role history for closer matches.</p>
          <Link className="cs-primary-button" href="/candidate/profile">
            Update profile
          </Link>
        </section>
      ) : (
        <div style={{ display: "grid", gap: 22 }}>
          {groupedSections.map((section) => (
            <section key={section.id} aria-label={section.title} style={{ display: "grid", gap: 12 }}>
              <h2 style={{ margin: 0, fontSize: 19 }}>{section.title}</h2>
              <div className={basePath === "/candidate/jobs" ? listing.finder : listing.grid}>
                {section.rows.map(renderJobCard)}
              </div>
            </section>
          ))}
        </div>
      )}

      <nav aria-label="Job result pages" style={{ display: "flex", justifyContent: "center", gap: 12, padding: 22 }}>
        <button className="cs-secondary-button" disabled={page <= 1 || loading} onClick={() => pageTo(page - 1)}>
          Previous
        </button>
        <button className="cs-secondary-button" disabled={!data.hasMore || loading} onClick={() => pageTo(page + 1)}>
          Next
        </button>
      </nav>

      <LiveMarkets
        key={JSON.stringify([values.q, values.location || userLocation?.city || ""])}
        query={values.q}
        location={values.location || userLocation?.city || ""}
        basePath={basePath}
      />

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
