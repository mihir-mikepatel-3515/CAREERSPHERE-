import { fetchJson, makeNormalizedJob } from "./provider-utils";
import type { JobSyncPage, JobSyncUnit, NormalizedJob } from "../types";
import { teachingOrigin, teachingPostingUrl, teachingPublication } from "../teaching-vacancies.mjs";

export const configured = () => process.env.TEACHING_VACANCIES_ENABLED === "true";

export async function fetchJobs(unit?: JobSyncUnit): Promise<JobSyncPage> {
  const page = Number(unit?.cursor?.page ?? 1);
  if (!Number.isInteger(page) || page<1 || page>10) throw new Error("Invalid Teaching Vacancies page");
  // The DfE publishes this listing feed under the Open Government Licence v3.
  const result = await fetchJson(`${teachingOrigin}/api/v1/jobs.json?page=${page}`,
    {headers:{Accept:"application/json"}}, "DfE Teaching Vacancies");
  if (!Array.isArray(result?.data) || result.info?.license?.url!=="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/") {
    throw new Error("Unexpected Teaching Vacancies feed format or licence");
  }
  const jobs: NormalizedJob[] = [];
  for (const row of result.data.slice(0,100)) {
    const url = teachingPostingUrl(row?.url);
    const published = teachingPublication(row?.datePosted);
    const deadline = typeof row?.validThrough==="string" && /T.*(?:Z|[+-]\d\d:\d\d)$/.test(row.validThrough)
      ? new Date(row.validThrough) : null;
    if (!url || !published || Date.parse(published)>Date.now() || !deadline || !(deadline.getTime()>Date.now()) ||
        row?.["@type"]!=="JobPosting" || !row.hiringOrganization?.name || !row.title) continue;
    const address = row.jobLocation?.address;
    if (address?.addressCountry!=="GB") continue;
    const employment = Array.isArray(row.employmentType) ? row.employmentType : [];
    const type = employment.includes("FULL_TIME") ? "full-time" : employment.includes("PART_TIME") ? "part-time" : null;
    if (!type) continue;
    const normalized = makeNormalizedJob({
      source:"teaching-vacancies",sourceName:"GOV.UK Teaching Vacancies",sourceUrl:url.href,applyUrl:url.href,
      externalId:url.pathname.slice(6),title:row.title,company:row.hiringOrganization.name,
      location:[address.addressLocality,address.addressRegion,"United Kingdom"].filter(Boolean).join(", "),
      country:"United Kingdom",remote:false,jobType:type,category:row.industry || "Education",
      description:row.description,postedAt:new Date(published),expiresAt:deadline,
    });
    if (normalized) jobs.push({...normalized,originalPostedAt:new Date(published),originalLanguage:"en",
      postalCode:address.postalCode});
  }
  return {jobs,hasMore:page<10 && page<Number(result.meta?.totalPages),cursor:{page:page+1}};
}
