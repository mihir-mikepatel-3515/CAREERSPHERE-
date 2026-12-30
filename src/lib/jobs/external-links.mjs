function cleanSearchTerm(value) {
  return String(value || "").trim().replace(/\s+/g, " ").slice(0, 120);
}

function slug(value) {
  return cleanSearchTerm(value)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function getSafeHttpUrl(value) {
  if (typeof value !== "string" || value.length > 2000) return "";
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return "";
    return url.href;
  } catch {
    return "";
  }
}

export function buildExternalPortalLinks({ query = "", location = "", jobType = "" } = {}) {
  const searchTerm = cleanSearchTerm(query);
  const locationTerm = cleanSearchTerm(location);
  const firstLocation = locationTerm.split(",")[0].trim();
  const remoteLocation = /^(remote|work from home|wfh)$/i.test(firstLocation);
  const querySlug = slug(searchTerm);
  const locationSlug = remoteLocation ? "" : slug(firstLocation);
  const naukriPath = querySlug && locationSlug
    ? `${querySlug}-jobs-in-${locationSlug}`
    : querySlug
      ? `${querySlug}-jobs`
      : locationSlug
        ? `jobs-in-${locationSlug}`
        : "jobs";
  const terms = [searchTerm, locationTerm].filter(Boolean).join(" ");
  const encodedTerms = encodeURIComponent(terms);
  const isFreelance = jobType === "freelance";

  return [
    {
      id: "naukri",
      name: "Naukri",
      description: locationTerm ? `Search ${searchTerm || "jobs"} near ${locationTerm}` : `Search ${searchTerm || "jobs"} in India`,
      href: `https://www.naukri.com/${naukriPath}`,
      limitation: "Naukri applies its own location and availability filters.",
    },
    {
      id: "upwork",
      name: "Upwork",
      description: `Search ${terms || "freelance jobs"}`,
      href: `https://www.upwork.com/nx/search/jobs/?q=${encodedTerms || "freelance"}`,
      limitation: "Search terms are passed to Upwork; refine location and contract filters there.",
    },
    {
      id: "freelancer",
      name: "Freelancer",
      description: `Search ${terms || "freelance projects"}`,
      href: `https://www.freelancer.com/search/projects/?query=${encodedTerms || "freelance"}`,
      limitation: "Search terms are passed to Freelancer; refine location and project filters there.",
    },
  ].filter((portal) => !isFreelance || portal.id !== "naukri");
}

// Imported links are for browser navigation and index lookups only.
export function publicListingUrl(value) {
  const href = getSafeHttpUrl(value);
  if (!href) return "";
  const host = new URL(href).hostname.replace(/\.$/,"");
  if (!host.includes(".") || /(?:^|\.)(localhost|local|internal|lan|home|test|invalid)$/.test(host)) return "";
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) return "";
  return href;
}
