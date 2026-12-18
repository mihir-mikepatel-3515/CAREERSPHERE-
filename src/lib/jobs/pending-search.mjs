export const PENDING_JOB_SEARCH_KEY = "careersphere_pending_job_search";
export const PENDING_JOB_SEARCH_MAX_AGE_MS = 24 * 60 * 60 * 1000;

const MAX_QUERY_LENGTH = 120;
const MAX_LOCATION_LENGTH = 100;

export function createPendingJobSearch(query, location, timestamp = Date.now()) {
  return {
    version: 1,
    query: String(query || "").trim().slice(0, MAX_QUERY_LENGTH),
    location: String(location || "").trim().slice(0, MAX_LOCATION_LENGTH),
    filters: {},
    redirectAfterAuth: true,
    timestamp,
  };
}

export function parsePendingJobSearch(value, now = Date.now()) {
  let candidate = value;
  if (typeof candidate === "string") {
    try {
      candidate = JSON.parse(candidate);
    } catch {
      return null;
    }
  }

  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) return null;
  if (
    candidate.version !== 1 ||
    candidate.redirectAfterAuth !== true ||
    typeof candidate.query !== "string" ||
    typeof candidate.location !== "string" ||
    !candidate.filters ||
    typeof candidate.filters !== "object" ||
    Array.isArray(candidate.filters) ||
    !Number.isFinite(candidate.timestamp) ||
    candidate.timestamp > now ||
    now - candidate.timestamp > PENDING_JOB_SEARCH_MAX_AGE_MS
  ) {
    return null;
  }

  return createPendingJobSearch(candidate.query, candidate.location, candidate.timestamp);
}

export function buildCandidateJobSearchUrl(search) {
  const params = new URLSearchParams();
  if (search.query) params.set("q", search.query);
  if (search.location) params.set("location", search.location);
  return `/candidate/jobs${params.size ? `?${params.toString()}` : ""}`;
}
