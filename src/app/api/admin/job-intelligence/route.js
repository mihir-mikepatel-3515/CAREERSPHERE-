import { z } from "zod";
import { after } from "next/server";
import { getAdminSessionUser, jsonError } from "@/lib/server/authStore";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { defaults, settingsSchema, requirementsSchema, verificationStates } from "@/lib/jobs/intelligence.mjs";
import { getMatchingSettings } from "@/lib/jobs/intelligence-server";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { corroborateVacancy,discoverEmployerPostings,mirrorProviders } from "@/lib/jobs/job-corroboration.mjs";
import { verifyNextVacancy } from "@/lib/jobs/job-verification.mjs";
import { authorizedPreviewProfile, previewMatching, recalculateNextPreview } from "@/lib/jobs/job-matching-admin";
import { indexVacancyEmbeddings } from "@/lib/jobs/job-embeddings";
import { interpretJobRequirements } from "@/lib/jobs/interpret-job-requirements";
import { translateNextJob } from "@/lib/jobs/job-translation";
import { canonicalRecruitmentUrl, recruitmentUrl } from "@/lib/jobs/verification.mjs";

async function admin(request) {
  const user = await getAdminSessionUser(request);
  return user?.role === "admin" ? user : null;
}

export async function GET(request) {
  if (!await admin(request)) return jsonError("Administrator sign-in required.",401);
  const db = createSupabaseAdminClient();
  const query = new URL(request.url).searchParams;
  const status = query.get("status") || "pending";
  const source = query.get("source");
  const page = Number(query.get("page") || 1);
  const additional = ["all","active-verified","flagged","invalid","duplicates","translated","translation-failed"];
  if (![...verificationStates,...additional].includes(status) || (source && !/^[a-z0-9_-]{1,60}$/.test(source)) ||
      !Number.isInteger(page) || page<1 || page>10000) return jsonError("Invalid review filter.",400);
  try {
    const [config,history,queue,metrics,sync,providers,previewProfiles,recalculations,failedTranslations] = await Promise.all([
      getMatchingSettings(), db.from("job_matching_history").select("revision,settings,created_at").order("revision",{ascending:false}).limit(20),
      db.rpc("job_intelligence_record_queue",{p_status:status,p_provider:source,p_offset:(page-1)*40}),
      db.rpc("job_intelligence_metrics"),
      db.from("sync_logs").select("provider,created_at").eq("status","success").order("created_at",{ascending:false}).limit(1),
      db.rpc("job_provider_verification_metrics"),
      db.from("job_preview_profiles").select("profile_id,label,career_profiles!inner(status)").eq("career_profiles.status","available").order("label").limit(50),
      db.from("job_match_recalculations").select("id,profile_id,status,revision,eligible_total,duration_ms").order("requested_at",{ascending:false}).limit(20),
      db.from("job_translations").select("job_id,source_language,attempts,jobs(title)").eq("state","failed")
        .order("attempt_at",{ascending:false}).limit(20),
    ]);
    if ([history,queue,metrics,sync,providers,previewProfiles,recalculations,failedTranslations].some(result => result.error)) throw new Error("Catalog read failed");
    return Response.json({ ...config, defaults, history:history.data, queue:queue.data.slice(0,40).map(job => ({...job, canCorroborate:mirrorProviders.includes(job.source)})), hasMore:queue.data.length>40,
      metrics:{ ...metrics.data, ...providers.data, lastSync:sync.data?.[0] || null },
      previewProfiles:previewProfiles.data, recalculations:recalculations.data, failedTranslations:failedTranslations.data,
    },{headers:{"Cache-Control":"private, no-store"}});
  } catch {
    return jsonError("Job intelligence information is unavailable.",503);
  }
}

const actions = z.discriminatedUnion("action",[
  z.object({action:z.literal("verify"),source:z.enum(["jobtech","greenhouse","lever","ashby","smartrecruiters","teaching-vacancies"]).optional(),jobId:z.string().uuid().optional()}).strict(),
  z.object({action:z.literal("find-publisher"),link:z.string().trim().max(2000)}).strict(),
  z.object({action:z.literal("interpret-requirements"),jobId:z.string().uuid()}).strict(),
  z.object({action:z.literal("discover-employer"),jobId:z.string().uuid(),requisition:z.string().trim().max(100).optional()}).strict(),
  z.object({action:z.literal("corroborate"),jobId:z.string().uuid(),link:z.string().trim().max(2000)}).strict(),
  z.object({action:z.literal("translate"),jobId:z.string().uuid().optional()}).strict(),
  z.object({action:z.literal("index")}).strict(),
  z.object({action:z.literal("preview"),profileId:z.string().uuid(),jobId:z.string().uuid(),settings:settingsSchema}).strict(),
  z.object({action:z.literal("recalculate"),profileId:z.string().uuid()}).strict(),
]);
const privateHeaders = {"Cache-Control":"private, no-store"};

export async function POST(request) {
  const administrator = await admin(request);
  if (!administrator) return jsonError("Administrator sign-in required.",401);
  const parsed = actions.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(parsed.error.issues[0].message,400);
  const action = parsed.data;
  const db = createSupabaseAdminClient();
  try {
    if (action.action === "interpret-requirements") {
      const limited = await enforceRateLimit(request,"job-interpret-requirements",{userId:administrator.id,limit:8,windowSeconds:60});
      if (limited) return limited;
      const interpretation = await interpretJobRequirements(db,action.jobId,request.signal);
      return interpretation ? Response.json({interpretation},{headers:privateHeaders}) : jsonError("Vacancy not found.",404);
    }
    if (action.action === "find-publisher") {
      if (!recruitmentUrl(action.link)) return jsonError("Enter an exact HTTPS publisher vacancy URL.",400);
      const {data,error} = await db.from("jobs").select("id,source,title,source_url,apply_url,original_posted_at,requirements")
        .eq("source_url",action.link).in("source",mirrorProviders).limit(2);
      if (error) throw error;
      if (!data.length) return jsonError("Publisher vacancy not found in the catalog.",404);
      if (data.length!==1) return jsonError("Multiple vacancies use this URL. Select the record from the review queue.",409);
      return Response.json({reviewJob:{...data[0],canCorroborate:true}},{headers:privateHeaders});
    }
    if (action.action === "discover-employer") {
      const discovery = await discoverEmployerPostings(db,action.jobId,action.requisition);
      return discovery ? Response.json({discovery},{headers:privateHeaders}) : jsonError("Publisher vacancy unavailable.",404);
    }
    if (action.action === "corroborate") {
      const restricted = await enforceRateLimit(request,"job-corroboration",{userId:administrator.id,limit:10,windowSeconds:60});
      if (restricted) return restricted;
      const result = await corroborateVacancy(db,{jobId:action.jobId,link:action.link,actor:administrator.id});
      return Response.json(result,{headers:privateHeaders});
    }
    if (action.action === "preview") {
      const limited = await enforceRateLimit(request,"job-compatibility-preview",{userId:administrator.id,limit:30,windowSeconds:60});
      if (limited) return limited;
      const report = await previewMatching(db,action.profileId,action.jobId,action.settings);
      if (!report) return jsonError("Authorized preview profile or vacancy unavailable.",404);
      const {error} = await db.from("operations_log").insert({
        actor:administrator.id,action:"Job compatibility preview",target:`${action.jobId}:${action.profileId}`,
      });
      if (error) return jsonError("The compatibility preview could not be audited.",503);
      return Response.json({report},{headers:privateHeaders});
    }
    if (action.action === "recalculate") {
      if (!await authorizedPreviewProfile(db,action.profileId)) return jsonError("Authorized preview profile unavailable.",404);
      const {revision} = await getMatchingSettings();
      const {error} = await db.from("job_match_recalculations").insert({profile_id:action.profileId,revision,status:"queued"});
      if (error && error.code !== "23505") throw error;
      after(() => recalculateNextPreview(db,AbortSignal.timeout(20000)).catch(() => {}));
      return Response.json({outcome:"queued"},{status:202,headers:privateHeaders});
    }
    const result = action.action === "verify" ? await verifyNextVacancy(db,{source:action.source,jobId:action.jobId}) :
      action.action === "translate" ? await translateNextJob(db,{jobId:action.jobId}) : await indexVacancyEmbeddings(db);
    return Response.json(result,{headers:privateHeaders});
  } catch {
    return jsonError("Vacancy processing is temporarily unavailable.",503);
  }
}

export async function PUT(request) {
  const user = await admin(request);
  if (!user) return jsonError("Administrator sign-in required.",401);
  const schema = z.union([
    z.object({settings:settingsSchema,revision:z.number().int().nonnegative()}).strict(),
    z.object({restoreRevision:z.number().int().positive(),revision:z.number().int().nonnegative()}).strict(),
  ]);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(parsed.error.issues[0].message,400);
  const db = createSupabaseAdminClient();
  let settings = parsed.data.settings;
  if ("restoreRevision" in parsed.data) {
    const entry = await db.from("job_matching_history").select("settings").eq("revision",parsed.data.restoreRevision).maybeSingle();
    if (entry.error) return jsonError("Could not read configuration history.",503);
    const historical = settingsSchema.safeParse(entry.data?.settings);
    if (!historical.success) return jsonError("Restorable configuration unavailable.",404);
    settings = historical.data;
  }
  const { data, error } = await db.rpc("set_job_matching_settings",{
    p_settings:settings, p_actor:user.id, p_expected:parsed.data.revision,
  });
  if (error) return jsonError("Could not save the matching configuration.",503);
  if (data === null) return jsonError("Matching settings changed. Reload before saving again.",409);
  return Response.json({ success:true, revision:data });
}

const nativeReviewProviders = new Set(["greenhouse","lever","ashby","smartrecruiters","jobtech"]);

const reviewSchema = z.object({
  id:z.string().uuid(), decision:z.enum(["admin-reviewed","conflicting","suspicious","rejected","expired"]),
  publicationDate:z.string().datetime({offset:true}).optional(), applicationUrl:z.string().max(2000).optional(),
  note:z.string().trim().min(8).max(1000), requirements:requirementsSchema.optional(),
}).strict();

export async function PATCH(request) {
  const user = await admin(request);
  if (!user) return jsonError("Administrator sign-in required.",401);
  const parsed = reviewSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Invalid review. Include the source evidence in a note.",400);
  const { id,decision,publicationDate,applicationUrl,note,requirements } = parsed.data;
  const db = createSupabaseAdminClient();
  const { data:job, error:readError } = await db.from("jobs")
    .select("source,source_url,status,expires_at,closed_at,source_content,updated_at,verification_status,apply_url,canonical_url,original_posted_at,last_verified_at").eq("id",id).maybeSingle();
  if (readError) return jsonError("Could not read the vacancy.",503);
  if (!job) return jsonError("Vacancy not found.",404);
  const now = new Date();
  const approved = decision === "admin-reviewed";
  const link = recruitmentUrl(applicationUrl || job.source_url);
  if (approved && (!link || !publicationDate || Date.parse(publicationDate)>now.getTime() ||
    job.status !== "active" || job.closed_at || ["careersphere","careersphere-sample"].includes(job.source) ||
    (job.expires_at && Date.parse(job.expires_at) <= now.getTime()))) {
    return jsonError("Approval requires an open vacancy, a reliable publication date and a specific HTTPS application URL.",400);
  }
  const mirror = mirrorProviders.includes(job.source);
  if (approved && !requirements) return jsonError("Review and save the structured requirements before approval.",400);
  if (approved && mirror) {
    const history = await db.from("job_verification_history").select("evidence")
      .eq("job_id",id).in("decision",["cross-verified","admin-reviewed"]).not("evidence->>provider","is",null).order("id",{ascending:false}).limit(1).maybeSingle();
    if (history.error) return jsonError("Could not read employer verification evidence.",503);
    const evidence = history.data?.evidence;
    if (!["cross-verified","admin-reviewed"].includes(job.verification_status) ||
        !evidence?.publishedAt || canonicalRecruitmentUrl(applicationUrl) !== canonicalRecruitmentUrl(evidence.url) ||
        publicationDate.slice(0,10) !== evidence.publishedAt.slice(0,10) ||
        !job.last_verified_at || Date.parse(job.last_verified_at) < now.getTime()-3*86400000) {
      return jsonError("Verify the employer posting before approval. Keep the confirmed publication date and application URL.",400);
    }
  }
  if (approved && !mirror && (!nativeReviewProviders.has(job.source) ||
      !["employer","government","admin-reviewed"].includes(job.verification_status) || !job.original_posted_at ||
      publicationDate.slice(0,10)!==job.original_posted_at.slice(0,10) ||
      canonicalRecruitmentUrl(applicationUrl)!==canonicalRecruitmentUrl(job.apply_url))) {
    return jsonError("Approval requires a previously verified official source. Keep the confirmed publication date and application URL.",400);
  }
  const patch = {
    verification_status:decision, last_verified_at:now.toISOString(), updated_at:now.toISOString(),
    ...(approved ? { original_posted_at:job.original_posted_at,
      apply_url:link.href, canonical_url:mirror ? job.canonical_url : canonicalRecruitmentUrl(link.href),preserve_verification:true } : {}),
    ...(decision === "expired" ? { status:"expired", closed_at:now.toISOString() } : {}),
    ...(approved && requirements ? { requirements } : {}),
  };
  const { data, error } = await db.rpc("review_job_intelligence",{p_id:id,p_actor:user.id,p_revision:job.updated_at,p_patch:patch,p_note:note});
  if (error) return jsonError("Could not save the vacancy review.",503);
  if (!data) return jsonError("Vacancy changed. Refresh and review again.",409);
  return Response.json({ success:true });
}
