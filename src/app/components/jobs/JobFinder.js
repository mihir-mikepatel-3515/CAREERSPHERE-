
"use client";

import { useMemo, useState } from "react";
import {
  BriefcaseBusiness,
  Search,
  Sparkles,
  SlidersHorizontal,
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
  experience: "All",
};

export default function JobFinder() {
  const [filters, setFilters] = useState(initialFilters);
  const [location, setLocation] = useState("");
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

    return sorted;
  }, [filters, location, sortBy]);

  function resetFilters() {
    setFilters(initialFilters);
    setLocation("");
    setSortBy("recent");
  }

  const activeFilterCount = [
    filters.country !== "All",
    filters.category !== "All",
    filters.workMode !== "All",
    filters.employmentType !== "All",
    filters.experience !== "All",
    Boolean(filters.search.trim()),
    Boolean(location.trim()),
  ].filter(Boolean).length;

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <section className={styles.hero}>
          <div className={styles.heroContent}>
            <span className={styles.eyebrow}>
              <Sparkles size={15} />
              YOUR NEXT OPPORTUNITY
            </span>

            <h1>Find a job that moves your career forward.</h1>

            <p>
              Explore opportunities in India and around the world.
              Search by skills, location, industry and work preference.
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
              Demo data · Not live vacancies
            </span>

            <label className={styles.sortControl}>
              <span>Sort by</span>
              <select
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
              >
                <option value="recent">Default order</option>
                <option value="title">Job title</option>
                <option value="company">Company</option>
              </select>
            </label>
          </div>
        </div>

        {filteredJobs.length > 0 ? (
          <div className={styles.jobGrid}>
            {filteredJobs.map((job) => (
              <JobCard job={job} key={job.id} />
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

        <p className={styles.disclaimer}>
          These listings are sample data created to demonstrate
          CareerSphere. They are not verified vacancies. Applying to
          these sample listings does not contact an employer.
        </p>
      </div>
    </div>
  );
}
