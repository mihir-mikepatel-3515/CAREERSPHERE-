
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
      "Pharmaceutical",
      "Manufacturing",
      "Banking & Finance",
      "Customer Service",
      "Sales & Marketing",
      "Healthcare",
      "Education",
      "Hospitality",
      "Logistics & Transportation",
      "Other",
    ],
  },
  {
    key: "salaryRange",
    label: "Salary / CTC",
    options: [
      { value: "All", label: "All packages" },
      { value: "10-plus", label: "10+ LPA (10 Lac+)" },
      { value: "5-10", label: "5 - 10 LPA" },
      { value: "0-5", label: "Up to 5 LPA" },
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
              id={`job-filter-${filter.key}`}
              name={filter.key}
              autoComplete="off"
              value={filters[filter.key] || "All"}
              onChange={(event) =>
                updateFilter(filter.key, event.target.value)
              }
            >
              {filter.options.map((option) => {
                const optionValue = typeof option === "string" ? option : option.value;
                const optionLabel = typeof option === "string" ? option : option.label;
                return (
                  <option value={optionValue} key={optionValue}>
                    {optionLabel}
                  </option>
                );
              })}
            </select>
          </label>
        ))}
      </div>
    </section>
  );
}
