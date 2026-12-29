/**
 * Heuristic Job Staleness & Ghost-Job Risk assessment.
 * Uses only observed listing metadata (posting date, expiry, description richness, company, apply link).
 */
export function assessJobStaleness(job = {}, nowMs = Date.now()) {
  if (!job || typeof job !== "object") {
    return {
      level: "Insufficient Data",
      ageDays: null,
      reasons: ["Listing metadata is unavailable."],
    };
  }

  const reasons = [];
  let ageDays = null;

  if (typeof job.postedDaysAgo === "number" && Number.isFinite(job.postedDaysAgo) && job.postedDaysAgo >= 0) {
    ageDays = Math.round(job.postedDaysAgo);
  } else {
    const rawDate = job.postedAt || job.created_at || job.publishedAt || job.datePosted;
    if (rawDate) {
      const parsed = Date.parse(rawDate);
      if (Number.isFinite(parsed)) {
        ageDays = Math.max(0, Math.round((nowMs - parsed) / 86400000));
      }
    }
  }

  if (job.expiresAt) {
    const expMs = Date.parse(job.expiresAt);
    if (Number.isFinite(expMs) && expMs < nowMs) {
      reasons.push("Listing expiration date has passed.");
      return { level: "High", ageDays, reasons };
    }
  }

  if (ageDays === null) {
    return {
      level: "Insufficient Data",
      ageDays: null,
      reasons: ["Posting date is not provided by the job source."],
    };
  }

  const descLen = String(job.description || "").trim().length;
  const hasCompany = Boolean(String(job.company || job.companyName || "").trim());
  const hasSalary = Boolean(job.salary || job.salaryMin || job.salaryMax || job.salaryText);

  if (ageDays > 45) {
    reasons.push(`Posted ${ageDays} days ago (>45 days).`);
  } else if (ageDays >= 21) {
    reasons.push(`Posted ${ageDays} days ago (aging listing).`);
  } else {
    reasons.push(`Posted ${ageDays} day${ageDays === 1 ? "" : "s"} ago.`);
  }

  if (descLen < 80) reasons.push("Short or generic job description.");
  if (!hasCompany) reasons.push("Company name not specified.");
  if (ageDays >= 30 && !hasSalary) reasons.push("No compensation details on an older listing.");

  let level = "Low";
  if (ageDays > 45 || (ageDays >= 30 && (!hasCompany || descLen < 80))) {
    level = "High";
  } else if (ageDays >= 21 || !hasCompany || descLen < 80) {
    level = "Moderate";
  }

  return { level, ageDays, reasons };
}
