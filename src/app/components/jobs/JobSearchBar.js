"use client";

import { Search, MapPin } from "lucide-react";
import styles from "./JobFinder.module.css";
import JobAutocompleteInput from "./JobAutocompleteInput";

export default function JobSearchBar({ search, setSearch, location, setLocation, onSubmit, loading = false }) {
  return (
    <form
      className={styles.searchBar}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit?.();
      }}
    >
      <JobAutocompleteInput
        type="keyword"
        id="job-search-query"
        name="q"
        label="Search jobs"
        placeholder="Job title, company or skills"
        icon={<Search size={19} />}
        value={search}
        onChange={setSearch}
        fieldClassName={styles.searchField}
      />
      <JobAutocompleteInput
        type="location"
        id="job-search-location"
        name="location"
        label="Search location"
        placeholder="City, state or country"
        icon={<MapPin size={19} />}
        value={location}
        onChange={setLocation}
        fieldClassName={styles.searchField}
      />

      <button type="submit" className={styles.searchSubmit} disabled={loading}>
        <Search size={16} /> {loading ? "Searching…" : "Search live jobs"}
      </button>
    </form>
  );
}
