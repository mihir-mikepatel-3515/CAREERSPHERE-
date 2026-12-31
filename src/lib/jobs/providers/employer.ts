import { fetchJson, makeNormalizedJob, normalizeJobType } from "./provider-utils.ts";
import type { JobSyncUnit, NormalizedJob } from "../types";

// Allow board identifiers only. Neither the request nor the queue supplies a destination URL.
const endpoints = {
  greenhouse: (board:string) => "https://boards-api.greenhouse.io/v1/boards/"+board+"/jobs?content=true",
  lever: (board:string) => "https://api.lever.co/v0/postings/"+board+"?mode=json&limit=100",
  ashby: (board:string) => "https://api.ashbyhq.com/posting-api/job-board/"+board,
};
type Source = keyof typeof endpoints;

// Public employer job boards for the isolated local index. Explicit configuration wins.
const localBoards: Record<Source, string> = {
  greenhouse: "razorpay:Razorpay,postman:Postman,meesho:Meesho,phonepe:PhonePe,groww:Groww,druva:Druva,pubmatic:PubMatic,stripe:Stripe,cloudflare:Cloudflare,databricks:Databricks,gitlab:GitLab,coinbase:Coinbase,twilio:Twilio,reddit:Reddit,airbnb:Airbnb,figma:Figma,dropbox:Dropbox,lyft:Lyft,pinterest:Pinterest,discord:Discord",
  lever: "zeta:Zeta,cred:CRED,netflix:Netflix,atlassian:Atlassian,spotify:Spotify,plaid:Plaid,zoox:Zoox,matchgroup:Match Group,highlevel:HighLevel,wealthsimple:Wealthsimple",
  ashby: "openai:OpenAI,notion:Notion,linear:Linear,ramp:Ramp,deel:Deel,vercel:Vercel,posthog:PostHog,deepgram:Deepgram,perplexity:Perplexity,elevenlabs:ElevenLabs",
};

export function employer(source:Source, name:string) {
  function boards() {
    const local = process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_SUPABASE_URL === "http://127.0.0.1:54321";
    return (process.env[source.toUpperCase()+"_BOARDS"] ?? (local ? localBoards[source] : "")).split(",")
      .map(pair=>pair.split(":").map(item=>item.trim()))
      .filter(([board,company])=>/^[a-z0-9_-]{1,70}$/i.test(board) && company && company.length<=150)
      .slice(0,20);
  }
  return {
    id:source, name,
    configured:()=>boards().length>0,
    buildUnits:()=>boards().map(([board])=>({board})),
    async fetchJobs({params, cursor}:JobSyncUnit) {
      const config=boards().find(([board])=>board===params.board);
      if (!config) throw new Error("Employer board not configured.");
      const [board,company]=config;
      const skip = Number(cursor?.skip || 0);
      if (!Number.isSafeInteger(skip) || skip < 0 || skip > 9900) throw new Error("Invalid board cursor.");
      const url = new URL(endpoints[source](board));
      if (source === "lever" && skip) url.searchParams.set("skip", String(skip));
      const payload=await fetchJson(url.href,{},name);
      const rows=source==="lever"?payload:payload.jobs;
      if(!Array.isArray(rows)) throw new Error("Invalid employer response.");
      const jobs:NormalizedJob[]=[];
      let complete = source!=="greenhouse" || !payload.meta?.total || payload.meta.total===rows.length;
      for(const row of rows){
        if(!row || row.isListed===false || row.isInternalOnly || row.isArchived) continue;
        const link=row.absolute_url || row.hostedUrl || row.jobUrl;
        if(!link || !String(link).startsWith("https://")){complete=false;continue;}
        const location=row.location?.name || row.categories?.location || row.location || "Location not specified";
        const job=makeNormalizedJob({
          title:row.title || row.text, company, location,
          remote: Boolean(row.isRemote || row.workplaceType==="remote" || /\bremote\b/i.test(location)),
          jobType:normalizeJobType(row.employmentType || row.categories?.commitment),
          description:row.descriptionPlain || row.description || row.descriptionHtml || row.content,
          category:row.department || row.departments?.[0]?.name || row.categories?.team || "Other",
          postedAt:row.publishedAt || row.createdAt || row.first_published || row.updated_at,
          expiresAt:row.application_deadline || row.applicationDeadline || null,
          source, sourceName:name, sourceUrl:link, externalId:board+":"+(row.id || link),
        });
        if (job) jobs.push({
          ...job, originalPostedAt: row.publishedAt || row.first_published || null,
          applyUrl: row.applyUrl || row.apply_url || link,
          originalLanguage: typeof row.language === "string" ? row.language : row.language?.code,
          workplace: row.workplaceType === "remote" ? "remote" : row.workplaceType === "hybrid" ? "hybrid" :
            ["on-site","onsite","onSite"].includes(row.workplaceType) ? "on-site" : undefined,
        });
        else complete=false;
      }
      const hasMore = source === "lever" && rows.length === 100 && skip < 9900;
      return { jobs, complete:complete && !(source==="lever" && skip===9900 && rows.length===100), hasMore, cursor: hasMore ? { skip: skip + 100 } : undefined };
    },
  };
}
