// Run with node --env-file=.env.local scripts/sync-gujarat.mjs
import {createClient} from "@supabase/supabase-js";
import {boards,fetchJobs} from "../src/lib/jobs/providers/smartrecruiters.mjs";
import {upsertProviderJobs} from "../src/lib/jobs/sync-core.mjs";
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
if(url!=="http://127.0.0.1:54321"||process.env.VERCEL) throw Error("Local database only");
const db=createClient(url,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
const provider="smartrecruiters";
const settings=await db.from("provider_settings").select("enabled").eq("provider",provider).maybeSingle();
if(settings.error||settings.data?.enabled===false) throw Error("Provider unavailable");
let completed=0;
for(const board of boards){
  const start=Date.now(), seen=new Set();
  let cursor,inserted=0,updated=0;
  const errors=[];
  try{
    do{
      const page=await fetchJobs({params:{board},cursor});
      const result=await upsertProviderJobs(db,page.jobs);
      for(const job of page.jobs) seen.add(job.externalId);
      inserted+=result.inserted;
      updated+=result.updated;
      cursor=page.hasMore?page.cursor:null;
    }while(cursor);
    // Only expire missing IDs after a complete, successful board scan.
    if (seen.size) {
      const prior=await db.from("jobs").select("external_id").eq("source",provider).eq("status","active").like("external_id",board+":%");
      if(prior.error)throw prior.error;
      const closed=prior.data.map(x=>x.external_id).filter(id=>!seen.has(id));
      if(closed.length){
        const result=await db.from("jobs").update({status:"expired"}).eq("source",provider).in("external_id",closed);
        if(result.error)throw result.error;
      }
    }
    completed++;
  }catch(error){errors.push(error.message)}
  const {error}=await db.from("sync_logs").insert({provider,fetched:seen.size,inserted,updated,failed:errors.length,duration_ms:Date.now()-start,status:errors.length?"failed":"success",error_messages:errors});
  console.log(board,seen.size,errors,error?.message||"");
  if(errors.some(e=>e.includes("429"))) break;
}
if(!completed)process.exitCode=1;
