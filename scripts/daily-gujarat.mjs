// Local-only development scheduler. A production environment uses the existing cron queue.
import {spawn} from "node:child_process";
import {setTimeout as delay} from "node:timers/promises";
import {createClient} from "@supabase/supabase-js";

const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
if(url!=="http://127.0.0.1:54321"||process.env.VERCEL)throw Error("Local Supabase required");
const db=createClient(url,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
const day=86400000;
for(;;){
  const {data,error}=await db.from("sync_logs").select("created_at").eq("provider","smartrecruiters")
    .eq("status","success").order("created_at",{ascending:false}).limit(1);
  if(error){await delay(3600000);continue;}
  const next=data?.length?Date.parse(data[0].created_at)+day:Date.now();
  console.log("Next local Gujarat sync",new Date(next).toISOString());
  await delay(Math.max(0,next-Date.now()));
  const exit=await new Promise(resolve=>{
    const child=spawn(process.execPath,["--env-file=.env.local","scripts/sync-gujarat.mjs"],{stdio:"inherit"});
    child.once("error",()=>resolve(1));
    child.once("exit",resolve);
  });
  if(exit!==0)await delay(3600000);
}
