import { createHash, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

const env = process.env;
const app = "http://localhost:3001";
if (env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321" ||
    !env.SUPABASE_SECRET_KEY || !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
  throw new Error("Run with node --env-file=.env.local scripts/benchmark-job-board.mjs against isolated local Supabase.");
}

const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const read = ({data,error}) => {
  if (error) throw new Error(error.message);
  return data;
};
const runId = randomUUID();
const employer = "Job Board Benchmark " + runId;
const users = [];
const profileBench = env.STEP_D_EMPLOYER_BENCHMARK==="1";
let employerId;
const workload = [
  {name:"recommendations", filters:{country:"India",sort:"best-match"}},
  {name:"keyword-and-salary", filters:{q:"frontend",city:"Surat",workMode:"hybrid",salaryMin:450000,sort:"relevance"}},
  {name:"dated-and-nearby", filters:{q:"Frontend Developer in Surat, hybrid, posted within seven days",
    postalCode:"395003",postalRadius:10,jobType:"full-time",sort:"nearest"}},
];
const stats = values => {
  const sorted = values.toSorted((a,b)=>a-b);
  const half = Math.floor(sorted.length/2);
  return {median:(sorted[half]+sorted[Math.floor((sorted.length-1)/2)])/2,
    p95:sorted[Math.ceil(sorted.length*.95)-1],max:sorted.at(-1)};
};

try {
  if (profileBench) {
    const website = `https://qa-${runId.slice(0,8)}.example.com/`;
    const record = read(await db.from("job_employers").insert({name:employer,website,source_url:website+"about",
      status:"verified",verified_at:new Date().toISOString(),facts:{technologies:["React"]}}).select("id").single());
    employerId=record.id;
  }
  const posted = Date.now()-86400000;
  read(await db.from("jobs").insert(Array.from({length:30},(_,index)=>({
    title:"React Frontend Developer "+String(index).padStart(2,"0"),company:employer,
    ...(employerId ? {employer_id:employerId} : {}),city:index%3 ? "Surat" : "Ahmedabad",
    state:"Gujarat",country:"India",job_type:"full-time",source:"ashby",source_name:"Ashby",external_id:runId+index,verification_status:"employer",
    original_posted_at:new Date(posted-index*1000).toISOString(),posted_at:new Date(posted-index*1000).toISOString(),
    last_verified_at:new Date(posted).toISOString(),skills:["React","TypeScript"],currency:"INR",
    salary_min:500000+index*1000,salary_max:650000+index*1000,
    requirements:{mandatorySkills:["React"],minimumMonths:12,qualifications:["BTech"],workplace:"hybrid",
      employmentType:"full-time",salaryPeriod:"annual",postalCode:"395003"},
    source_url:`https://jobs.ashbyhq.com/qa/${runId}/${index}`,apply_url:`https://jobs.ashbyhq.com/qa/${runId}/${index}`,
    dedupe_key:`qa-step-c-perf-${runId}-${index}`,source_content:{language:"en",description:"Build frontend components in React."},
  }))));
  for (const {name,filters} of workload) {
    const credentials = {email:`step-c-perf-${name}-${runId}@example.com`,password:`Qa!9${runId}`};
    const {user} = read(await db.auth.admin.createUser({...credentials,email_confirm:true}));
    users.push(user.id);
    const {id} = read(await db.from("career_profiles").insert({user_id:user.id,profile_name:"Performance QA",status:"available",
      profile_data:{professionalHeadline:"React Frontend Developer",technicalSkills:["React","TypeScript"],
        personalInfo:{city:"Surat",country:"India"},education:[{degree:"BTech"}],
        workExperience:[{jobTitle:"React Frontend Developer",startDate:"2018-01",endDate:"2023-06"}]},
    }).select("id").single());
    read(await db.from("user_preferences").upsert({user_id:user.id,active_profile_id:id}));
    read(await db.from("job_preferences").insert({user_id:user.id,profile_id:id,
      preferences:{country:"India",workplace:"hybrid",salary:450000,employment:["full-time"]}}));
    const jar = new Map();
    const session = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL,env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{
      cookies:{getAll:()=>[...jar.values()],setAll:updates=>updates.forEach(cookie=>jar.set(cookie.name,cookie))},
    });
    read(await session.auth.signInWithPassword(credentials));
    const cookie = [...jar.values()].map(entry=>`${entry.name}=${encodeURIComponent(entry.value)}`).join("; ");
    const input = JSON.stringify({mode:"verified",employer,...(employerId ? {employerId} : {}),...filters});
    async function request() {
      const started = performance.now();
      const response = await fetch(app+"/api/job-board",{method:"POST",headers:{cookie,"content-type":"application/json"},body:input});
      if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
      const body = await response.json();
      const ms = Math.round(performance.now()-started);
      const signature = createHash("sha256").update(JSON.stringify([body.total,body.jobs.map(({title,matchScore})=>[title,matchScore])])).digest("hex");
      const phases = Object.fromEntries(response.headers.get("server-timing").split(", ").map(value=>{
        const [phase,duration] = value.split(";dur=");
        return [phase,Number(duration)];
      }));
      if (!body.total || !body.jobs.every(job=>job.matchScore>=80)) throw new Error(`${name}: invalid benchmark result`);
      return {ms,phases,signature,total:body.total};
    }
    const first = await request();
    await request();
    const samples = [];
    for (let index=0;index<50;index+=1) {
      const result = await request();
      if (result.signature!==first.signature) throw new Error(`${name}: results changed during measurement`);
      samples.push(result);
    }
    console.log(JSON.stringify({name,requests:samples.length,total:first.total,signature:first.signature,firstMs:first.ms,
      ...stats(samples.map(({ms})=>ms)),hits:samples.filter(({phases})=>Object.hasOwn(phases,"cacheHit")).length,
      phases:Object.fromEntries(Object.keys({...first.phases,...samples.at(-1).phases}).flatMap(phase=>{
        const values = samples.flatMap(({phases})=>Object.hasOwn(phases,phase) ? [phases[phase]] : []);
        return values.length ? [[phase,stats(values)]] : [];
      })),slowest:samples.toSorted((a,b)=>b.ms-a.ms)[0].phases}));
    if (employerId) {
      const measureEmployer = async ()=>{
        const started=performance.now();
        const response=await fetch(`${app}/api/jobs/employers?id=${employerId}`,{headers:{cookie}});
        const body=await response.json();
        if (!response.ok || body.employer?.id!==employerId || body.activity?.active!==30) {
          throw new Error(`Employer details returned HTTP ${response.status} or unexpected data`);
        }
        return Math.round(performance.now()-started);
      };
      await measureEmployer();
      await measureEmployer();
      const times=[];
      for(let index=0;index<50;index+=1) times.push(await measureEmployer());
      console.log(JSON.stringify({name:`employer-details-${name}`,requests:times.length,...stats(times)}));
    }
  }
} finally {
  read(await db.from("jobs").delete().eq("company",employer));
  if (employerId) read(await db.from("job_employers").delete().eq("id",employerId));
  for (const id of users) read(await db.auth.admin.deleteUser(id));
}
