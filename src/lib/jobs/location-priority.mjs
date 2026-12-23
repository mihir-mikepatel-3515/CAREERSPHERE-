import { findLocationMatch, haversineKm } from "./gujarat-locations.mjs";

export function detectWorkMode(job) {
  const text = `${job?.title || ""} ${job?.location || ""} ${job?.description || ""}`;
  if (/\bhybrid\b/i.test(text)) return "hybrid";
  if (job?.remote || /\b(remote|work from home|wfh)\b/i.test(text)) return "remote";
  return "on-site";
}

export function detectSector(job) {
  const source = String(job?.source || "").toLowerCase();
  const text = `${job?.company || ""} ${job?.category || ""} ${job?.title || ""}`;
  if (source === "government" || source === "ncs" || /\b(government|govt|psu|gujarat police|gpsc|upsc|ssc|railways|municipal|corporation)\b/i.test(text)) {
    return "government";
  }
  return "private";
}

export function detectExperienceLevel(job) {
  const text = `${job?.title || ""} ${job?.description || ""}`;
  if (/\b(iti|diploma|apprentice|trainee)\b/i.test(text)) return "diploma-iti";
  if (/\b(fresher|entry[\s-]level|graduate|0[\s-]1\s*year|intern)\b/i.test(text)) return "fresher";
  if (/\b(senior|lead|principal|staff|architect|head|director|manager)\b/i.test(text)) return "senior";
  if (/\b(mid[\s-]level|2[\s-]5\s*years|3\+?\s*years)\b/i.test(text)) return "mid";
  return "junior";
}

export function computeJobDistanceKm(job, userLocation) {
  if (!userLocation) return null;
  const userLat = Number(userLocation.lat);
  const userLon = Number(userLocation.lon);
  const userRef =
    Number.isFinite(userLat) && Number.isFinite(userLon)
      ? { lat: userLat, lon: userLon }
      : findLocationMatch([userLocation.city, userLocation.district, userLocation.state].filter(Boolean).join(", "));
  if (!userRef) return null;

  const jobLoc = findLocationMatch(
    [job?.city, job?.state, job?.location].filter(Boolean).join(", ")
  );
  if (!jobLoc) return null;
  return haversineKm(userRef.lat, userRef.lon, jobLoc.lat, jobLoc.lon);
}

export function classifyJobGeoTier(job, userLocation, radiusKm = 50) {
  const isRemote = Boolean(job?.remote) || detectWorkMode(job) === "remote";
  const jobText = `${job?.city || ""} ${job?.state || ""} ${job?.country || ""} ${job?.location || ""}`.toLowerCase();
  const dist = computeJobDistanceKm(job, userLocation);

  const userCity = String(userLocation?.city || "").trim().toLowerCase();
  const userDistrict = String(userLocation?.district || "").trim().toLowerCase();
  const userState = String(userLocation?.state || "").trim().toLowerCase();
  const userCountry = String(userLocation?.country || "").trim().toLowerCase();

  if (userCity && (jobText.includes(userCity) || (dist !== null && dist <= radiusKm))) {
    return 1; // Current city or nearby area
  }
  if (userDistrict && jobText.includes(userDistrict)) {
    return 2; // Candidate's district
  }
  if (userState && (jobText.includes(userState) || (userState === "gujarat" && Boolean(findLocationMatch(jobText)?.state === "Gujarat")))) {
    return 3; // Candidate's state
  }
  if (/\bindia\b/i.test(jobText) || (userCountry === "india" && findLocationMatch(jobText)?.country === "India")) {
    return 4; // Across India
  }
  if (isRemote) {
    return 5; // Remote opportunities
  }
  return 6; // International
}

export function rankScoredJobs(scoredRows, userLocation, radiusKm = 50) {
  return [...scoredRows].sort((a, b) => {
    const tierA = classifyJobGeoTier(a.job, userLocation, radiusKm);
    const tierB = classifyJobGeoTier(b.job, userLocation, radiusKm);
    if (tierA !== tierB) return tierA - tierB;

    const scoreA = a.matchScore ?? 0;
    const scoreB = b.matchScore ?? 0;
    if (scoreA !== scoreB) return scoreB - scoreA;

    const distA = a.distanceKm ?? Number.MAX_SAFE_INTEGER;
    const distB = b.distanceKm ?? Number.MAX_SAFE_INTEGER;
    if (distA !== distB) return distA - distB;

    return new Date(b.job.postedAt || 0).getTime() - new Date(a.job.postedAt || 0).getTime();
  });
}
