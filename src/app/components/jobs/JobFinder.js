"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  BriefcaseBusiness,
  Search,
  Sparkles,
  SlidersHorizontal,
  ExternalLink,
} from "lucide-react";

import { getAllJobs } from "@/services/jobService";
import { filterJobs, getNormalizedSalaryInr } from "@/lib/utils";

import JobSearchBar from "./JobSearchBar";
import JobFilters from "./JobFilters";
import JobCard from "./JobCard";
import { MotionStaggerItem } from "@/app/components/common/MotionPrimitives";

import styles from "./JobFinder.module.css";

const initialFilters = {
  search: "",
  country: "All",
  category: "All",
  workMode: "All",
  employmentType: "All",
  salaryRange: "All",
  experience: "All",
};

const COUNTRY_CODES = {
  India: "in",
  "United States": "us",
  "United Kingdom": "gb",
  Canada: "ca",
  Australia: "au",
  "United Arab Emirates": "ae",
  Germany: "de",
  France: "fr",
  Singapore: "sg",
  "New Zealand": "nz",
  Worldwide: "worldwide",
  International: "worldwide",
};

const CATEGORY_ALIASES = {
  "Other Industries": "Other",
  "Hotel & Restaurant": "Hospitality",
  "Logistics": "Logistics & Transportation",
  "Construction": "Other",
  "Construction & Real Estate": "Other",
};

function getInitialQueryState(searchParams) {
  const keyword =
    searchParams.get("search") ||
    searchParams.get("keyword") ||
    "";
  const locationQuery = searchParams.get("location") || "";
  const rawCategory = searchParams.get("category") || "";
  const region = (searchParams.get("region") || "").toLowerCase();
  const salaryParam = searchParams.get("salary") || "All";

  let country = "All";
  let workMode = "All";
  let nextLocation = locationQuery;

  if (region === "gujarat") {
    country = "India";
    if (!nextLocation) nextLocation = "Gujarat";
  } else if (region === "india") {
    country = "India";
  } else if (region === "international") {
    country = "International";
  } else if (region === "remote") {
    country = "Worldwide";
    workMode = "Remote";
  }

  const normalizedCategory =
    CATEGORY_ALIASES[rawCategory] || rawCategory || "All";

  return {
    filters: {
      ...initialFilters,
      search: keyword,
      country,
      workMode,
      category: normalizedCategory,
      salaryRange: ["10-plus", "5-10", "0-5"].includes(salaryParam)
        ? salaryParam
        : "All",
    },
    location: nextLocation,
  };
}

function JobFinderContent({ basePath = "/candidate/jobs" }) {
  const searchParams = useSearchParams();
  const queryKey = searchParams.toString();

  return (
    <JobFinderInner
      key={queryKey}
      initialQueryState={getInitialQueryState(searchParams)}
      basePath={basePath}
    />
  );
}

function JobFinderInner({ initialQueryState, basePath }) {
  const [filters, setFilters] = useState(initialQueryState.filters);
  const [location, setLocation] = useState(initialQueryState.location);
  const [sortBy, setSortBy] = useState("recent");
  const [showFilters, setShowFilters] = useState(true);

  const [allJobs, setAllJobs] = useState([]);
  const [liveSearch, setLiveSearch] = useState({
    connected: false,
    loading: false,
    error: "",
    jobs: [],
    cursor: null,
    markets: [],
    sources: [],
    partial: false,
  });

  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      getAllJobs()
        .then((jobs) => { if (!cancelled) setAllJobs(jobs); })
        .catch(() => { if (!cancelled) setAllJobs([]); });
    };
    queueMicrotask(refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      cancelled = true;
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  const filteredJobs = useMemo(() => {
    const results = filterJobs(allJobs, filters);
    const query = location.trim().toLowerCase();

    const locationFiltered = query
      ? results.filter((job) =>
        [
          job.location,
          job.city,
          job.state,
          job.country,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(query)
      )
      : results;

    const sorted = [...locationFiltered];

    if (sortBy === "title") {
      sorted.sort((a, b) => a.title.localeCompare(b.title));
    }

    if (sortBy === "company") {
      sorted.sort((a, b) => a.company.localeCompare(b.company));
    }

    if (sortBy === "salary-desc") {
      sorted.sort((a, b) => getNormalizedSalaryInr(b) - getNormalizedSalaryInr(a));
    }

    return sorted;
  }, [allJobs, filters, location, sortBy]);

  const filteredLiveJobs = useMemo(() => {
    const results = filterJobs(liveSearch.jobs, {
      ...filters,
      search: "",
      country: "All",
    });
    const sorted = [...results];
    if (sortBy === "title") sorted.sort((a, b) => a.title.localeCompare(b.title));
    if (sortBy === "company") sorted.sort((a, b) => a.company.localeCompare(b.company));
    return sorted;
  }, [liveSearch.jobs, filters, sortBy]);

  async function searchLiveJobs(options = {}) {
    const selectedCountry = options.country || COUNTRY_CODES[filters.country] || "in";
    const selectedLocation = options.location ?? location.trim();
    const selectedQuery = options.query ?? filters.search.trim();
    const append = Boolean(options.append);
    const cursor = append ? liveSearch.cursor : null;

    setLiveSearch((current) => append
      ? { ...current, loading: true, error: "" }
      : { connected: false, loading: true, error: "", jobs: [], cursor: null, markets: [], sources: [], partial: false }
    );
    const params = new URLSearchParams({
      q: selectedQuery,
      location: selectedLocation,
      country: selectedCountry,
      remote: String(filters.workMode === "Remote"),
    });
    if (cursor) params.set("cursor", cursor);

    try {
      const response = await fetch(`/api/jobs?${params.toString()}`, { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Live job search is unavailable.");

      setLiveSearch((current) => {
        const combined = append ? [...current.jobs, ...(payload.jobs || [])] : payload.jobs || [];
        const uniqueJobs = [...new Map(combined.map((job) => [job.id, job])).values()];
        return {
          connected: true,
          loading: false,
          error: "",
          jobs: uniqueJobs,
          cursor: payload.cursor || null,
          markets: payload.marketsSearched || [payload.country],
          sources: payload.sources || [],
          partial: Boolean(payload.partial),
        };
      });
    } catch (error) {
      setLiveSearch((current) => ({
        ...current,
        loading: false,
        error: error.message || "Live job search is unavailable.",
      }));
    }
  }

  function resetFilters() {
    setFilters(initialFilters);
    setLocation("");
    setSortBy("recent");
  }

  function applyQuickPreset(preset) {
    if (preset === "all") {
      resetFilters();
      setLiveSearch((current) => ({ ...current, connected: false, error: "" }));
      return;
    }

    if (preset === "live") {
      searchLiveJobs();
      return;
    }

    if (preset === "gujarat") {
      const isGujarat = location.trim().toLowerCase() === "gujarat";
      setFilters((current) => ({
        ...current,
        country: isGujarat ? "All" : "India",
      }));
      setLocation(isGujarat ? "" : "Gujarat");
      return;
    }

    if (preset === "india") {
      setFilters((current) => ({
        ...current,
        country: current.country === "India" && !location ? "All" : "India",
      }));
      if (location.trim().toLowerCase() === "gujarat") setLocation("");
      return;
    }

    if (preset === "global") {
      setFilters((current) => ({
        ...current,
        country: "Worldwide",
      }));
      setLocation("");
      searchLiveJobs({ country: "worldwide", location: "" });
      return;
    }

    if (preset === "remote") {
      setFilters((current) => ({
        ...current,
        workMode: current.workMode === "Remote" ? "All" : "Remote",
      }));
    }
  }

  const activeFilterCount = [
    filters.country !== "All",
    filters.category !== "All",
    filters.workMode !== "All",
    filters.employmentType !== "All",
    filters.salaryRange !== "All",
    filters.experience !== "All",
    Boolean(filters.search.trim()),
    Boolean(location.trim()),
  ].filter(Boolean).length;

  const portalQuery = [
    filters.search.trim() || (filters.category !== "All" ? filters.category : "Software Engineer"),
  ]
    .filter(Boolean)
    .join(" ");

  const portalLocation =
    location.trim() ||
    (filters.country === "India"
      ? "India"
      : filters.country === "All"
        ? "India"
        : filters.country);

  const portalLinks = [
    {
      name: "LinkedIn Jobs",
      href: `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(portalQuery)}&location=${encodeURIComponent(portalLocation)}`,
    },
    {
      name: "Naukri (India / Gujarat)",
      href: `https://www.naukri.com/${encodeURIComponent(portalQuery.toLowerCase().replace(/\s+/g, "-"))}-jobs-in-${encodeURIComponent(portalLocation.toLowerCase().replace(/[^a-z0-9]+/g, "-"))}`,
    },
    {
      name: "Indeed India",
      href: `https://in.indeed.com/jobs?q=${encodeURIComponent(portalQuery)}&l=${encodeURIComponent(portalLocation)}`,
    },
    {
      name: "Glassdoor",
      href: `https://www.glassdoor.co.in/Job/jobs.htm?sc.keyword=${encodeURIComponent(`${portalQuery} ${portalLocation}`)}`,
    },
  ];

  const isGujaratActive = location.trim().toLowerCase() === "gujarat";
  const visibleJobs = liveSearch.connected ? filteredLiveJobs : filteredJobs;

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <JobSearchBar
          search={filters.search}
          setSearch={(value) => setFilters((current) => ({ ...current, search: value }))}
          location={location}
          setLocation={setLocation}
          onSubmit={() => searchLiveJobs()}
          loading={liveSearch.loading}
        />

        <section className={styles.hero}>
          <div className={styles.heroContent}>
            <span className={styles.eyebrow}>
              <Sparkles size={15} />
              GUJARAT · INDIA · GLOBAL OPPORTUNITIES
            </span>

            <h1>Find a job that moves your career forward.</h1>

            <p>
              Find live opportunities in Navsari, Valsad, Surat, Vapi, across Gujarat and India, or search worldwide markets.
            </p>
          </div>

          <div className={styles.heroIcon}>
            <BriefcaseBusiness size={58} strokeWidth={1.4} />
          </div>
        </section>

        <div className={styles.quickFilterChips} role="group" aria-label="Quick job filters">
          <button
            type="button"
            className={`${styles.quickChip} ${activeFilterCount === 0 ? styles.quickChipActive : ""}`}
            onClick={() => applyQuickPreset("all")}
          >
            Sample jobs ({allJobs.length})
          </button>
          <button
            type="button"
            className={`${styles.quickChip} ${liveSearch.connected ? styles.quickChipActive : ""}`}
            onClick={() => applyQuickPreset("live")}
          >
            Search live jobs
          </button>
          <button
            type="button"
            className={`${styles.quickChip} ${isGujaratActive ? styles.quickChipActive : ""}`}
            onClick={() => applyQuickPreset("gujarat")}
          >
            Gujarat Hubs
          </button>
          <button
            type="button"
            className={`${styles.quickChip} ${filters.country === "India" && !isGujaratActive ? styles.quickChipActive : ""}`}
            onClick={() => applyQuickPreset("india")}
          >
            All India
          </button>
          <button
            type="button"
            className={`${styles.quickChip} ${filters.country === "Worldwide" ? styles.quickChipActive : ""}`}
            onClick={() => applyQuickPreset("global")}
          >
            Global / International
          </button>
          <button
            type="button"
            className={`${styles.quickChip} ${filters.workMode === "Remote" ? styles.quickChipActive : ""}`}
            onClick={() => applyQuickPreset("remote")}
          >
            Remote
          </button>
        </div>

        <div className={styles.quickFilterChips} role="group" aria-label="South Gujarat job searches">
          {["Navsari", "Valsad", "Surat", "Vapi"].map((city) => (
            <button
              key={city}
              type="button"
              className={styles.cityChip}
              onClick={() => {
                setFilters((current) => ({ ...current, country: "India" }));
                setLocation(`${city}, Gujarat`);
                searchLiveJobs({ country: "in", location: `${city}, Gujarat` });
              }}
            >
              Jobs in {city}
            </button>
          ))}
        </div>

        <div className={styles.filterToolbar}>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => setShowFilters((value) => !value)}
          >
            <SlidersHorizontal size={17} />
            {showFilters ? "Hide filters" : "Show filters"}
            {activeFilterCount > 0 && (
              <span className={styles.filterCount}>
                {activeFilterCount}
              </span>
            )}
          </button>

          {activeFilterCount > 0 && (
            <button
              type="button"
              className={styles.clearFiltersButton}
              onClick={resetFilters}
            >
              Clear all
            </button>
          )}
        </div>

        {showFilters && (
          <JobFilters
            filters={filters}
            setFilters={setFilters}
            onReset={resetFilters}
          />
        )}

        <div className={styles.resultsHeader}>
          <div>
            <h2>Available opportunities</h2>
            <p>
              {liveSearch.connected
                ? `${filteredLiveJobs.length} live jobs loaded${liveSearch.sources?.length ? ` from ${liveSearch.sources.length} feeds` : ""}${liveSearch.partial ? " · some feeds unavailable" : ""}`
                : `${filteredJobs.length} sample ${filteredJobs.length === 1 ? "job" : "jobs"} in the local catalog`}
            </p>
          </div>

          <div className={styles.resultsControls}>
            <span className={styles.demoNotice}>
              {liveSearch.connected ? "Live listings · Apply in-app or make a tailored CV" : "Sample listings · Press Search live jobs for current openings"}
            </span>

            <label className={styles.sortControl}>
              <span>Sort by</span>
              <select
                id="job-sort-by"
                name="sortBy"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
              >
                <option value="recent">Default order</option>
                <option value="salary-desc">Highest package first</option>
                <option value="title">Job title</option>
                <option value="company">Company</option>
              </select>
            </label>
          </div>
        </div>

        {liveSearch.error && (
          <p className={styles.providerMessage} role="status">
            {liveSearch.error} The sample catalog remains available while the public feeds recover.
          </p>
        )}

        {visibleJobs.length > 0 ? (
          <div className={styles.jobGrid}>
            {visibleJobs.map((job, idx) => (
              <MotionStaggerItem index={idx} key={job.id}>
                <JobCard job={job} basePath={basePath} />
              </MotionStaggerItem>
            ))}
          </div>
        ) : (
          <div className={styles.emptyState}>
            <div>
              <Search size={28} />
            </div>

            <h3>{liveSearch.connected ? "No live matches on this page" : "No matching sample jobs found"}</h3>

            <p>
              Try changing your search words or removing some filters.
            </p>

            <button type="button" onClick={resetFilters}>
              Clear all filters
            </button>
          </div>
        )}

        {liveSearch.connected && liveSearch.cursor && (
          <button
            type="button"
            className={styles.loadMoreButton}
            onClick={() => searchLiveJobs({ append: true })}
            disabled={liveSearch.loading}
          >
            {liveSearch.loading ? "Loading more…" : "Load more live jobs"}
          </button>
        )}

        <section className={styles.livePortalBox}>
          <div>
            <strong>Search more job boards</strong>
            <p>
              Open live listings matching &ldquo;{portalQuery}&rdquo; in &ldquo;{portalLocation}&rdquo; on external job networks:
            </p>
          </div>

          <div className={styles.livePortalLinks}>
            {portalLinks.map((portal) => (
              <a
                key={portal.name}
                href={portal.href}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.livePortalLink}
              >
                {portal.name}
                <ExternalLink size={14} />
              </a>
            ))}
          </div>
        </section>

        <p className={styles.disclaimer}>
          India results are fetched live from JobsForce India, Workers Town, and Youth4work where available. Worldwide results use Jobicy’s recent remote feed. Jobicy links open the Jobicy listing; India feeds provide application links. CareerSphere shows only provider results and does not claim a million active listings.
        </p>
      </div>
    </div>
  );
}

export default function JobFinder({ basePath = "/candidate/jobs" }) {
  return (
    <Suspense
      fallback={
        <div className={styles.page}>
          <div className={styles.container}>Loading job listings...</div>
        </div>
      }
    >
      <JobFinderContent basePath={basePath} />
    </Suspense>
  );
}
