"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  BriefcaseBusiness,
  Search,
  Sparkles,
  SlidersHorizontal,
  ExternalLink,
} from "lucide-react";

import { jobsData } from "@/data/jobsData";
import { filterJobs } from "@/lib/utils";

import JobSearchBar from "./JobSearchBar";
import JobFilters from "./JobFilters";
import JobCard from "./JobCard";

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

const CATEGORY_ALIASES = {
  "Other Industries": "Other",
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

  const filteredJobs = useMemo(() => {
    const results = filterJobs(jobsData, filters);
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
      sorted.sort((a, b) => (Number(b.salaryMax) || 0) - (Number(a.salaryMax) || 0));
    }

    return sorted;
  }, [filters, location, sortBy]);

  function resetFilters() {
    setFilters(initialFilters);
    setLocation("");
    setSortBy("recent");
  }

  function applyQuickPreset(preset) {
    if (preset === "all") {
      resetFilters();
      return;
    }

    if (preset === "10-plus") {
      setFilters((current) => ({
        ...current,
        salaryRange: current.salaryRange === "10-plus" ? "All" : "10-plus",
      }));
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
        country: current.country === "International" ? "All" : "International",
      }));
      setLocation("");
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
    filters.salaryRange === "10-plus" ? "10 LPA" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const portalLocation =
    location.trim() ||
    (filters.country === "India"
      ? "Gujarat, India"
      : filters.country === "All"
        ? "Gujarat, India"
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

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <section className={styles.hero}>
          <div className={styles.heroContent}>
            <span className={styles.eyebrow}>
              <Sparkles size={15} />
              GUJARAT · INDIA · GLOBAL OPPORTUNITIES
            </span>

            <h1>Find a job that moves your career forward.</h1>

            <p>
              Explore 10+ LPA &amp; all-level roles across Gujarat (Ahmedabad,
              Gandhinagar, Surat, Vadodara, Rajkot), India, and around the globe.
            </p>
          </div>

          <div className={styles.heroIcon}>
            <BriefcaseBusiness size={58} strokeWidth={1.4} />
          </div>
        </section>

        <JobSearchBar
          search={filters.search}
          setSearch={(value) =>
            setFilters((current) => ({
              ...current,
              search: value,
            }))
          }
          location={location}
          setLocation={setLocation}
        />

        <div className={styles.quickFilterChips} role="group" aria-label="Quick job filters">
          <button
            type="button"
            className={`${styles.quickChip} ${activeFilterCount === 0 ? styles.quickChipActive : ""}`}
            onClick={() => applyQuickPreset("all")}
          >
            All Jobs ({jobsData.length})
          </button>
          <button
            type="button"
            className={`${styles.quickChip} ${filters.salaryRange === "10-plus" ? styles.quickChipActive : ""}`}
            onClick={() => applyQuickPreset("10-plus")}
          >
            10+ LPA (10 Lac+)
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
            className={`${styles.quickChip} ${filters.country === "International" ? styles.quickChipActive : ""}`}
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
              {filteredJobs.length} demo{" "}
              {filteredJobs.length === 1 ? "job" : "jobs"} found
            </p>
          </div>

          <div className={styles.resultsControls}>
            <span className={styles.demoNotice}>
              Sample listings · Connect live API for 10+ lakh feeds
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

        {filteredJobs.length > 0 ? (
          <div className={styles.jobGrid}>
            {filteredJobs.map((job) => (
              <JobCard job={job} basePath={basePath} key={job.id} />
            ))}
          </div>
        ) : (
          <div className={styles.emptyState}>
            <div>
              <Search size={28} />
            </div>

            <h3>No matching jobs found</h3>

            <p>
              Try changing your search words or removing some filters.
            </p>

            <button type="button" onClick={resetFilters}>
              Clear all filters
            </button>
          </div>
        )}

        <section className={styles.livePortalBox}>
          <div>
            <strong>Search 10+ Lakh Live Global &amp; India Vacancies</strong>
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
          Built-in listings above are sample data created to demonstrate
          CareerSphere filtering across Gujarat, India, global hubs, and 10+ LPA roles.
          Use the external job portal links above for live employer vacancies until a backend job-aggregator feed is connected.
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
