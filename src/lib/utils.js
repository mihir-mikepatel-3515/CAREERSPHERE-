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

export function filterJobs(jobs, filters) {
  const search = filters.search.trim().toLowerCase();

  return jobs.filter((job) => {
    const searchableText = [
      job.title,
      job.company,
      job.location,
      job.category,
      ...(job.skills || [])
    ].join(" ").toLowerCase();

    if (search && !searchableText.includes(search)) return false;
    if (filters.country && filters.country !== "All" && job.country !== filters.country) return false;
    if (filters.workMode && filters.workMode !== "All" && job.workMode !== filters.workMode) return false;
    if (filters.employmentType && filters.employmentType !== "All" && job.employmentType !== filters.employmentType) return false;
    if (filters.category && filters.category !== "All" && job.category !== filters.category) return false;

    if (filters.experience !== "All") {
      const [min, max] = filters.experience.split("-").map(Number);
      if (job.maxExperience < min || job.minExperience > max) return false;
    }

    return true;
  });
}
