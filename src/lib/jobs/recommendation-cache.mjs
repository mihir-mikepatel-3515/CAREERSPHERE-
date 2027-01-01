import { createHash } from "node:crypto";

export const SCORING_ALGORITHM_VERSION = "2.0.1";

export function recommendationQueryKey(filters, locationVersion) {
  const {page: _page, cursor: _cursor, ...query} = filters;
  return createHash("sha256").update(JSON.stringify([
    6, SCORING_ALGORITHM_VERSION, locationVersion, query,
  ])).digest("base64url");
}

export function recommendationExpiry(matching, maximumAge, now = new Date()) {
  const day = 86400000;
  const time = now.getTime();
  let expires = Math.min(time + 30000, Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1));
  for (const {job} of matching) {
    const posted = Date.parse(job.original_posted_at);
    const verified = Date.parse(job.last_verified_at);
    const extendedFreshness = job.verification_status === "government" ||
      (job.verification_status === "admin-reviewed" && job.requirements?.longRunning === true);
    for (const boundary of [Date.parse(job.expires_at),
      verified + (time >= posted + 14 * day ? 3 : 7) * day,
      time < posted + 14 * day ? posted + 14 * day : NaN,
      !extendedFreshness || !job.expires_at ? posted + maximumAge * day : NaN]) {
      if (Number.isFinite(boundary)) expires = Math.min(expires, boundary);
    }
  }
  return expires;
}
