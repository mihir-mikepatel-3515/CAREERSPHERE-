import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getAdminSessionUser, jsonError } from "@/lib/server/authStore";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { employerFactsSchema, employerUrl } from "@/lib/jobs/employer-facts.mjs";
import { employerFields, employerRecheckChanges, employerRow, employerSource, refreshEmployer, saveEmployer,
  verifiedBoardKey } from "@/lib/jobs/employer-intelligence";

const headers = {"Cache-Control":"private, no-store"};
const statuses = ["pending","verified","blocked","rejected"];
const uuid = z.string().uuid();
const note = z.string().trim().min(4).max(700);
const source = z.string().refine(employerUrl);
const board = z.string().regex(/^(ashby|greenhouse|lever|smartrecruiters):[a-z0-9_-]{1,70}$/).nullable();
const input = z.discriminatedUnion("action",[
  z.object({action:z.literal("create"),name:z.string().trim().min(1).max(150),website:source,source_url:source,board_key:board,note}).strict(),
  z.object({action:z.enum(["edit","approve","reject","block","unblock","refresh"]),id:uuid,revision:z.number().int().positive(),note,
    source_url:source.optional(),board_key:board.optional(),facts:employerFactsSchema.optional()}).strict(),
  z.object({action:z.literal("link-vacancy"),id:uuid,revision:z.number().int().positive(),jobId:uuid,note}).strict(),
  z.object({action:z.literal("report"),id:uuid,disposition:z.enum(["resolved","dismissed"]),note}).strict(),
]);
const unwrap = result => {
  if (result.error) throw result.error;
  return result.data;
};

export async function GET(request) {
  const user = await getAdminSessionUser(request);
  if (user?.role!=="admin") return jsonError("Administrator sign-in required.",401);
  const params = new URL(request.url).searchParams;
  const query = (params.get("q") || "").trim().slice(0,120);
  const view = params.get("status") || "";
  const id = params.get("id");
  if (id && !uuid.safeParse(id).success) return jsonError("Choose a valid employer.",400);
  const page = z.coerce.number().int().min(1).max(1000).safeParse(params.get("page") || "1");
  if (!page.success || (view && ![...statuses,"reported","duplicates"].includes(view))) return jsonError("Invalid employer filter.",400);
  try {
    const db = createSupabaseAdminClient();
    const reports = unwrap(await db.from("job_employer_reports").select("id,employer_id,category,reason,created_at,disposition")
      .eq("disposition","open").order("created_at",{ascending:false}).limit(100));
    if (id) {
      const [employer,history] = await Promise.all([employerRow(db,id),db.from("job_employer_history")
        .select("id,action,note,source_url,actor,created_at").eq("employer_id",id).order("created_at",{ascending:false}).limit(50)]);
      return employer ? Response.json({employer,reports:reports.filter(report=>report.employer_id===id),history:unwrap(history)},{headers})
        : jsonError("Employer not found.",404);
    }
    let search = db.from("job_employers").select(employerFields,{count:"exact"}).order("name").order("id");
    if (query) search = search.ilike("name",`%${query.replace(/[\\%_]/g,"\\$&")}%`);
    if (view==="duplicates") {
      const duplicates = unwrap(await db.rpc("job_employer_duplicate_ids"));
      search = search.in("id",duplicates.length ? duplicates : ["00000000-0000-0000-0000-000000000000"]);
    }
    if (view==="reported") search = search.in("id",reports.length ? [...new Set(reports.map(report=>report.employer_id))] : ["00000000-0000-0000-0000-000000000000"]);
    if (statuses.includes(view)) search = search.eq("status",view);
    const rows = await search.range((page.data-1)*25,page.data*25-1);
    return Response.json({employers:unwrap(rows),total:rows.count,reports},{headers});
  } catch {
    return jsonError("Employer Management is temporarily unavailable.",503);
  }
}

export async function POST(request) {
  const user = await getAdminSessionUser(request);
  if (user?.role!=="admin") return jsonError("Administrator sign-in required.",401);
  const limited = await enforceRateLimit(request,"admin-employer-update",{userId:user.id,limit:30,windowSeconds:60});
  if (limited) return limited;
  const parsed = input.safeParse(await request.json().catch(()=>null));
  if (!parsed.success) return jsonError("Check the employer information and review note.",400);
  const {action,id,revision,note:reason} = parsed.data;
  try {
    const db = createSupabaseAdminClient();
    if (action==="report") {
      const employerId = unwrap(await db.rpc("review_job_employer_report",{p_id:id,p_disposition:parsed.data.disposition,p_note:reason,p_actor:user.id}));
      return employerId ? Response.json({employerId},{headers}) : jsonError("The open report no longer exists.",409);
    }
    if (action==="link-vacancy") {
      const linked = unwrap(await db.rpc("link_verified_job_employer",{p_employer:id,p_revision:revision,
        p_job:parsed.data.jobId,p_note:reason,p_actor:user.id}));
      return linked ? Response.json({employerId:id},{headers}) : jsonError("The vacancy is unverified, has a different employer, or is already linked elsewhere.",409);
    }
    if (action==="create") {
      const {name,source_url,board_key} = parsed.data;
      const website = employerUrl(parsed.data.website).origin+"/";
      if (!employerSource({website,source_url}) || !verifiedBoardKey(name,board_key)) return jsonError("Use the official company origin and a configured board identity.",400);
      const employer = await saveEmployer(db,null,{name,website,source_url,board_key},action,reason,user.id);
      return Response.json({employer},{headers,status:201});
    }
    const row = await employerRow(db,id);
    if (!row) return jsonError("Employer not found.",404);
    if (row.revision!==revision) return jsonError("Employer changed. Reload before saving.",409);
    if (row.status==="blocked" && !["unblock","block"].includes(action)) return jsonError("Unblock the employer before making other changes.",409);
    if (action==="unblock" && row.status!=="blocked") return jsonError("The employer is not blocked.",409);
    let changes = {};
    let message;
    if (action==="edit" || action==="approve") {
      const {source_url,board_key,facts} = parsed.data;
      if (source_url && !employerSource({...row,source_url})) return jsonError("The evidence URL must be on the official company origin.",400);
      if (!verifiedBoardKey(row.name,board_key)) return jsonError("Use an existing configured employer board.",400);
      if (facts?.logo && employerUrl(facts.logo).origin!==employerUrl(row.website).origin) {
        return jsonError("Use a logo published on the official company origin.",400);
      }
      changes = {...(source_url ? {source_url} : {}),...(board_key!==undefined ? {board_key} : {}),...(facts ? {facts} : {})};
      if (action==="approve") Object.assign(changes,{status:"verified",verified_at:new Date().toISOString()});
      else if (row.status==="verified") Object.assign(changes,{status:"pending",verified_at:null});
    } else if (action==="refresh") {
      const refresh = await refreshEmployer(row);
      if (refresh.outcome==="not-configured") return jsonError("Automatic access to this company origin is not configured. Use manual review with official evidence.",409);
      message=refresh.outcome;
      changes=employerRecheckChanges(row,refresh);
    } else {
      changes={status:{reject:"rejected",block:"blocked",unblock:row.status_before_block || "pending"}[action]};
    }
    return Response.json({employer:await saveEmployer(db,row,changes,action,message ? `${reason} (${message})` : reason,user.id),outcome:message},{headers});
  } catch (error) {
    if (error?.code==="23505") return jsonError("This verified origin or board is already registered.",409);
    if (error?.code==="40001") return jsonError("Employer changed. Reload before saving.",409);
    return jsonError("Unable to save the employer change.",503);
  }
}
