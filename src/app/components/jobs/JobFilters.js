
"use client";

import { SlidersHorizontal, RotateCcw } from "lucide-react";
import styles from "./JobFinder.module.css";

const filterOptions = [
  {
    key: "country",
    label: "Country",
    options: [
      "All",
      "India",
      "Canada",
      "United States",
      "United Kingdom",
      "Germany",
      "International",
    ],
  },
  {
    key: "category",
    label: "Industry",
    options: [
      "All",
      "IT & Software",
      "Engineering",
      "Customer Service",
      "Sales & Marketing",
      "Manufacturing",
      "Banking & Finance",
      "Healthcare",
      "Education",
      "Hospitality",
      "Other",
    ],
  },
  {
    key: "workMode",
    label: "Work mode",
    options: ["All", "Remote", "Hybrid", "On-site"],
  },
  {
    key: "employmentType",
    label: "Job type",
    options: [
      "All",
      "Full-time",
      "Part-time",
      "Contract",
      "Temporary",
      "Internship",
      "Freelance",
      "Apprenticeship",
    ],
  },
  {
    key: "experience",
    label: "Experience",
    options: [
      "All",
      "0-1",
      "0-2",
      "1-3",
      "2-4",
      "3-5",
      "5-10",
    ],
  },
];

export default function JobFilters({
  filters,
  setFilters,
  onReset,
}) {
  function updateFilter(key, value) {
    setFilters((current) => ({
      ...current,
      [key]: value,
    }));
  }

  return (
    <section className={styles.filterPanel}>
      <div className={styles.filterHeading}>
        <div>
          <SlidersHorizontal size={18} />
          <strong>Filters</strong>
        </div>

        <button type="button" onClick={onReset}>
          <RotateCcw size={14} />
          Reset
        </button>
      </div>

      <div className={styles.filterGrid}>
        {filterOptions.map((filter) => (
          <label className={styles.filterItem} key={filter.key}>
            <span>{filter.label}</span>

            <select
              value={filters[filter.key] || "All"}
              onChange={(event) =>
                updateFilter(filter.key, event.target.value)
              }
            >
              {filter.options.map((option) => (
                <option value={option} key={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </section>
  );
}
