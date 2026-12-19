import { fetchJson, makeNormalizedJob, normalizeJobType } from "./provider-utils";
import type { JobSyncUnit, NormalizedJob } from "../types";

// Allow board identifiers only. Neither the request nor the queue supplies a destination URL.
const endpoints = {
  greenhouse: (board:string) => "https://boards-api.greenhouse.io/v1/boards/"+board+"/jobs?content=true",
  lever: (board:string) => "https://api.lever.co/v0/postings/"+board+"?mode=json&limit=100",
  ashby: (board:string) => "https://api.ashbyhq.com/posting-api/job-board/"+board,
};
type Source = keyof typeof endpoints;

export function employer(source:Source, name:string) {
  function boards() {
    return (process.env[source.toUpperCase()+"_BOARDS"] || "").split(",")
      .map(pair=>pair.split(":").map(item=>item.trim()))
      .filter(([board,company])=>/^[a-z0-9_-]{1,70}$/i.test(board) && company && company.length<=150)
      .slice(0,20);
  }
  return {
    id:source, name,
    configured:()=>boards().length>0,
    buildUnits:()=>boards().map(([board])=>({board})),
    async fetchJobs({params}:JobSyncUnit) {
      const config=boards().find(([board])=>board===params.board);
      if (!config) throw new Error("Employer board not configured.");
      const [board,company]=config;
      const payload=await fetchJson(endpoints[source](board),{},name);
      const rows=source==="lever"?payload:payload.jobs;
      if(!Array.isArray(rows)) throw new Error("Invalid employer response.");
      const jobs:NormalizedJob[]=[];
      for(const row of rows.slice(0,500)){
        if(!row || row.isListed===false) continue;
        const link=row.absolute_url || row.hostedUrl || row.jobUrl;
        if(!link || !String(link).startsWith("https://"))continue;
        const location=row.location?.name || row.categories?.location || row.location || "Location not specified";
        const job=makeNormalizedJob({
          title:row.title || row.text, company, location,
          remote: Boolean(row.isRemote || row.workplaceType==="remote" || /\bremote\b/i.test(location)),
          jobType:normalizeJobType(row.employmentType || row.categories?.commitment),
          description:row.descriptionPlain || row.description || row.content,
          category:row.department || row.departments?.[0]?.name || row.categories?.team || "Other",
          postedAt:row.publishedAt || row.createdAt || row.first_published || row.updated_at,
          source, sourceName:name, sourceUrl:link, externalId:board+":"+(row.id || link),
        });
        if(job) jobs.push(job);
      }
      return jobs;
    },
  };
}
