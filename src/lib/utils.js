export function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}

export function formatDate(date) {
  if (!date) return "";

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric"
  }).format(new Date(date));
}

export function isTenPlusLpaJob(job) {
  const salaryText = String(job?.salary || "").toUpperCase();
  const isLpa = salaryText.includes("LPA");

  if (isLpa) {
    return (Number(job.salaryMin) || 0) >= 1000000 || (Number(job.salaryMax) || 0) >= 1000000;
  }

  // International/remote roles paying >= $25k / €25k / £25k equivalent also exceed 10 LPA.
  if (
    salaryText.includes("USD") ||
    salaryText.includes("CAD") ||
    salaryText.includes("EUR") ||
    salaryText.includes("GBP")
  ) {
    return (Number(job.salaryMin) || 0) >= 25000;
  }

  return false;
}

export function filterJobs(jobs, filters) {
  const search = filters.search.trim().toLowerCase();

  return jobs.filter((job) => {
    const searchableText = [
      job.title,
      job.company,
      job.location,
      job.city,
      job.state,
      job.category,
      ...(job.skills || [])
    ].join(" ").toLowerCase();

    if (search && !searchableText.includes(search)) return false;

    if (filters.country && filters.country !== "All") {
      if (filters.country === "International") {
        if (job.country === "India") return false;
      } else if (job.country !== filters.country) {
        return false;
      }
    }

    if (filters.workMode && filters.workMode !== "All" && job.workMode !== filters.workMode) return false;
    if (filters.employmentType && filters.employmentType !== "All" && job.employmentType !== filters.employmentType) return false;
    if (filters.category && filters.category !== "All" && job.category !== filters.category) return false;

    if (filters.salaryRange && filters.salaryRange !== "All") {
      const salaryText = String(job.salary || "").toUpperCase();
      const isLpa = salaryText.includes("LPA");
      const min = Number(job.salaryMin) || 0;
      const max = Number(job.salaryMax) || min;

      if (filters.salaryRange === "10-plus" && !isTenPlusLpaJob(job)) {
        return false;
      }
      if (filters.salaryRange === "5-10") {
        if (!isLpa || max < 500000 || min >= 1000000) return false;
      }
      if (filters.salaryRange === "0-5") {
        if (!isLpa || min >= 500000) return false;
      }
    }

    if (filters.experience !== "All") {
      const [min, max] = filters.experience.split("-").map(Number);
      if (job.maxExperience < min || job.minExperience > max) return false;
    }

    return true;
  });
}
