import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getRequestSessionUser } from "@/lib/server/authStore";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { generateAI } from "@/lib/server/ai/aiRouter";
import { profileProgress } from "@/lib/profileProgress.mjs";
import { applyCvPlan, cvEvidence, inventory, rankPrompt, selectEvidence, writePrompt, checkPrompt } from "@/lib/server/ai/jobCv.mjs";

const inputSchema = z.object({
  owner:z.string().uuid(), id:z.string().min(1).max(512),
  title:z.string().trim().min(2).max(240), company:z.string().max(250),
  description:z.string().trim().min(25).max(60000),
  skills:z.array(z.string().max(200)).max(200),
});
const inFlight = new Map();
const problem = (error,status) => Response.json({error},{status});

async function generate(userId, job, report) {
  const db = await createClient();
  const {data,error} = await db.from("user_data").select("data").eq("user_id",userId)
    .eq("data_key","careersphere-profile-"+userId).maybeSingle();
  if(error) return {error:"Could not load your saved profile. Retry after syncing."};
  if(!data?.data || !profileProgress(data.data).resumeUnlocked)
    return {error:"Complete at least 50% of your Master Profile before creating a CV."};
  report("Identifying relevant and transferable capabilities…");
  const evidence = cvEvidence(data.data);
  const {facts} = evidence;
  if(!Object.keys(facts.rows).length) return {error:"Add skills, projects or experience to your Master Profile first."};
  async function ask(system, payload) {
    const response = await generateAI({userId,feature:"resume-assist",system,
      signal:AbortSignal.timeout(85000),maxOutputTokens:2048,
      messages:[{role:"user",content:JSON.stringify(payload)}]});
    if(response.provider==="rules") throw Error("offline");
    const parsed=JSON.parse(response.text.replace(/^\s*```(?:json)?\s*|\s*```\s*$/gi,""));
    return {...response,parsed};
  }
  const {title,description,skills} = job;
  const items=inventory(evidence).map((item,index)=>({index,...item}));
  const ranking=await ask(rankPrompt,{target:{title,description,skills},items});
  const {priority,sections,passages,focus}=selectEvidence(evidence,ranking.parsed.priority,job);
  for(let attempt=0;attempt<2;attempt++) {
    report(attempt ? "Revising unverified wording…" : "Rewriting your CV for "+title+"…");
    const result=await ask(writePrompt+(attempt ? " Use only words and claims present in the supplied evidence. Reorder clauses and simplify." : ""),
      {focus,headline:facts.headline,passages:passages.map(p=>p.source.slice(0,attempt ? 2 : 4))});
    report("Checking rewritten claims against your approved experience…");
    const {summary,texts}=result.parsed;
    if(!Array.isArray(texts)||texts.length!==passages.length) continue;
    const edits=passages.map(({key},i)=>({key,text:texts[i]}));
    let content;
    try { content=applyCvPlan(evidence,job,{priority,sections,summary,edits}); }
    catch (error) {
      if (!(error instanceof z.ZodError) && !["summary","unsupported edit","missing rewrite","unknown evidence"].includes(error.message)) throw error;
      continue;
    }
    const check=await ask(checkPrompt,{facts,summary,edits});
    if(check.parsed?.supported===true)
      return {...content,provider:result.provider,model:result.model};
  }
  return {error:"The rewrite contained claims we couldn’t verify. Retry or clarify your Master Profile."};
}

export async function POST(request) {
  const user=await getRequestSessionUser(request);
  if(!user) return problem("Sign in to create a tailored CV.",401);
  const limited=await enforceRateLimit(request,"job-cv",{userId:user.id,limit:15,windowSeconds:600});
  if(limited)return limited;
  if(!request.headers.get("content-type")?.startsWith("application/json"))return problem("Invalid job request.",400);
  const input=inputSchema.safeParse(await request.json().catch(()=>null));
  if(!input.success || input.data.owner!==user.id)return problem("Select an available job with a complete description in Job Finder.",400);
  const job=input.data;
  const key=JSON.stringify(job);
  const encoder=new TextEncoder();
  let closed=false;
  const body=new ReadableStream({
    cancel(){closed=true},
    async start(controller){
      const send=value=>{if(!closed)controller.enqueue(encoder.encode(JSON.stringify(value)+"\n"))};
      try {
        send({stage:"Loading your approved Master Profile…"});
        if(!inFlight.has(key)){
          const task=generate(user.id,job,stage=>send({stage})).finally(()=>inFlight.delete(key));
          inFlight.set(key,task);
        }
        send(await inFlight.get(key));
      } catch(error) {
        const invalid = error instanceof SyntaxError || error instanceof z.ZodError ||
          ["summary","unsupported edit","missing rewrite","unknown evidence"].includes(error.message);
        send({error: invalid ? "The rewrite was incomplete or changed your facts. Please retry." :
          error.status===429 ? "AI request limit reached. Wait a minute, then retry." :
          "AI generation is unavailable. Check your AI provider settings and retry."});
      } finally { if(!closed) controller.close(); }
    }
  });
  return new Response(body,{headers:{"Content-Type":"application/x-ndjson","Cache-Control":"no-store"}});
}
