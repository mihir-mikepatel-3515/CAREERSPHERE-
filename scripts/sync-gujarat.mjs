// Run with node --env-file=.env.local scripts/sync-gujarat.mjs
import {createClient} from "@supabase/supabase-js";
import {boards,fetchJobs} from "../src/lib/jobs/providers/smartrecruiters.mjs";
import {upsertProviderJobs} from "../src/lib/jobs/sync-core.mjs";
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
if(url!=="http://127.0.0.1:54321"||process.env.VERCEL) throw Error("Local database only");
const db=createClient(url,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
import {employer} from "../src/lib/jobs/providers/employer.ts";
import {notices} from "../src/lib/jobs/providers/gujarat-government.mjs";
import {portals} from "../src/lib/jobs/gujarat.mjs";
const expired=await db.from("jobs").update({status:"expired"}).eq("status","active").lte("expires_at",new Date().toISOString());
if(expired.error)throw expired.error;
process.env.NODE_ENV="development";
for(const [provider,units,read] of [
  ["government",Object.keys(portals),async ({params})=>({jobs:await notices(params.board)})],
  ...["greenhouse","lever","ashby"].map(source=>{
    const adapter=employer(source,source[0].toUpperCase()+source.slice(1));
    return [source,adapter.buildUnits().map(unit=>unit.board),adapter.fetchJobs];
  }),
  ["smartrecruiters",boards,fetchJobs],
]){
const settings=await db.from("provider_settings").select("enabled").eq("provider",provider).maybeSingle();
if(settings.error||settings.data?.enabled===false) { console.warn(provider,"unavailable");continue; }
let completed=0;
for(const board of units){
  const start=Date.now(), seen=new Set();
  let cursor,inserted=0,updated=0;
  const errors=[];
  try{
    do{
      const page=await read({params:{board},cursor});
      if(page.complete===false)throw Error("Incomplete board response");
      const result=await upsertProviderJobs(db,page.jobs);
      for(const job of page.jobs) seen.add(job.externalId);
      inserted+=result.inserted;
      updated+=result.updated;
      cursor=page.hasMore?page.cursor:null;
    }while(cursor);
    // Only expire missing IDs after a complete, successful board scan.
    if (provider!=="government" || seen.size) {
      const prefix=provider==="government"?board.toLowerCase():board;
      let after="";
      for(;;){
        const prior=await db.from("jobs").select("id,external_id")
          .eq("source",provider).eq("status","active").like("external_id",prefix.replaceAll("_","\\_")+":%")
          .gt("external_id",after).order("external_id").limit(100);
        if(prior.error)throw prior.error;
        if(!prior.data.length)break;
        after=prior.data.at(-1).external_id;
        const closed=prior.data.filter(row=>!seen.has(row.external_id)).map(row=>row.id);
        if(closed.length){
          const result=await db.from("jobs").update({status:"expired"}).eq("source",provider).in("id",closed);
          if(result.error)throw result.error;
        }
      }
    }
    completed++;
  }catch(error){errors.push(error.message)}
  const {error}=await db.from("sync_logs").insert({provider,fetched:seen.size,inserted,updated,failed:errors.length,duration_ms:Date.now()-start,status:errors.length?"failed":"success",error_messages:errors});
  console.log(board,seen.size,errors,error?.message||"");
  if(errors.some(e=>e.includes("429"))) break;
}
if(!completed)process.exitCode=1;
}
