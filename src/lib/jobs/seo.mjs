const EMPLOYMENT_TYPES = {
  "full-time": "FULL_TIME",
  "part-time": "PART_TIME",
  contract: "CONTRACTOR",
  freelance: "CONTRACTOR",
  internship: "INTERN",
};

function cleanText(value) {
  return String(value || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

export function createJobPostingJsonLd(job, siteUrl = "https://careersphere.example") {
  if (!job?.title || !job?.company) return null;
  const location = job.location || job.location_text || [job.city, job.state, job.country].filter(Boolean).join(", ");
  const schema = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: cleanText(job.title),
    description: cleanText(job.description || job.snippet),
    datePosted: job.postedAt || job.posted_at || undefined,
    validThrough: job.expiresAt || job.expires_at || undefined,
    employmentType: EMPLOYMENT_TYPES[job.jobType || job.job_type] || "FULL_TIME",
    hiringOrganization: {
      "@type": "Organization",
      name: cleanText(job.company),
      ...(job.companyLogo || job.company_logo ? { logo: job.companyLogo || job.company_logo } : {}),
    },
    identifier: { "@type": "PropertyValue", name: cleanText(job.sourceName || job.source_name || "CareerSphere"), value: String(job.id || "") },
    url: `${siteUrl.replace(/\/$/, "")}/jobs/${encodeURIComponent(String(job.id || ""))}`,
  };
  if (job.remote) {
    schema.jobLocationType = "TELECOMMUTE";
    if (job.country) schema.applicantLocationRequirements = { "@type": "Country", name: cleanText(job.country) };
  } else if (location) {
    schema.jobLocation = {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: cleanText(job.city || location),
        ...(job.state ? { addressRegion: cleanText(job.state) } : {}),
        ...(job.country ? { addressCountry: cleanText(job.country) } : {}),
      },
    };
  }
  const rawMin = job.salaryMin ?? job.salary_min;
  const rawMax = job.salaryMax ?? job.salary_max;
  const min = rawMin == null || rawMin === "" ? Number.NaN : Number(rawMin);
  const max = rawMax == null || rawMax === "" ? Number.NaN : Number(rawMax);
  if (Number.isFinite(min) || Number.isFinite(max)) {
    schema.baseSalary = {
      "@type": "MonetaryAmount",
      currency: job.currency || "USD",
      value: {
        "@type": "QuantitativeValue",
        ...(Number.isFinite(min) ? { minValue: min } : {}),
        ...(Number.isFinite(max) ? { maxValue: max } : {}),
        unitText: "YEAR",
      },
    };
  }
  return schema;
}

export function serializeJsonLd(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
