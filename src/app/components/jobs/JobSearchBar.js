"use client";

import { Search, MapPin, X } from "lucide-react";
import styles from "./JobFinder.module.css";

export default function JobSearchBar({ search, setSearch, location, setLocation, onSubmit, loading = false }) {
  return (
    <form
      className={styles.searchBar}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit?.();
      }}
    >
      <label className={styles.searchField}>
        <Search size={19} />
        <input
          id="job-search-query"
          name="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Job title, company or skills"
          aria-label="Search jobs"
        />
        {search && (
          <button type="button" onClick={() => setSearch("")} aria-label="Clear search">
            <X size={17} />
          </button>
        )}
      </label>

      <label className={styles.searchField}>
        <MapPin size={19} />
        <input
          id="job-search-location"
          name="location"
          autoComplete="off"
          value={location}
          onChange={(event) => setLocation(event.target.value)}
          placeholder="City, state or country"
          aria-label="Search location"
        />
        {location && (
          <button type="button" onClick={() => setLocation("")} aria-label="Clear location">
            <X size={17} />
          </button>
        )}
      </label>

      <button type="submit" className={styles.searchSubmit} disabled={loading}>
        <Search size={16} /> {loading ? "Searching…" : "Search live jobs"}
      </button>
    </form>
  );
}
