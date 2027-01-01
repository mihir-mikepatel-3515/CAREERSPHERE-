export const teachingOrigin = "https://teaching-vacancies.service.gov.uk";

export function teachingPostingUrl(value) {
  const url = typeof value==="string" ? URL.parse(value) : null;
  return url?.origin===teachingOrigin && !url.search && !url.username && !url.password && !url.hash &&
    /^\/jobs\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(url.pathname) ? url : null;
}

export function teachingPublication(value) {
  if (typeof value!=="string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const timestamp = new Date(value+"T00:00:00.000Z");
  return Number.isFinite(timestamp.getTime()) && timestamp.toISOString().startsWith(value) ? timestamp.toISOString() : null;
}
