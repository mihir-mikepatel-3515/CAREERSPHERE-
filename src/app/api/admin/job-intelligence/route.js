import { z } from "zod";
import { getAdminSessionUser, jsonError } from "@/lib/server/authStore";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { defaults, settingsSchema, requirementsSchema, verificationStates } from "@/lib/jobs/intelligence.mjs";
import { getMatchingSettings } from "@/lib/jobs/intelligence-server";
import { verifyNextVacancy } from "@/lib/jobs/job-verification.mjs";
import { indexVacancyEmbeddings } from "@/lib/jobs/job-embeddings";
import { translateNextJob } from "@/lib/jobs/job-translation";
import { canonicalRecruitmentUrl, recruitmentUrl } from "@/lib/jobs/verification.mjs";

async function admin(request) {
  const user = await getAdminSessionUser(request);
  return user?.role === "admin" ? user : null;
}

export async function GET(request) {
  if (!await admin(request)) return jsonError("Administrator sign-in required.",401);
  const db = createSupabaseAdminClient();
  const status = new URL(request.url).searchParams.get("status") || "pending";
  if (!verificationStates.includes(status)) return jsonError("Invalid review status.",400);
  try {
    const [config,history,queue,metrics,sync] = await Promise.all([
      getMatchingSettings(), db.from("job_matching_history").select("revision,settings,created_at").order("revision",{ascending:false}).limit(20),
      status === "cross-verified" ? db.rpc("job_corroborated_queue") : db.from("jobs").select("id,title,company,source,source_url,apply_url,original_posted_at,expires_at,verification_status,requirements")
        .eq("verification_status",status).order("posted_at",{ascending:false}).limit(40),
      db.rpc("job_intelligence_metrics"),
      db.from("sync_logs").select("provider,created_at").eq("status","success").order("created_at",{ascending:false}).limit(1),
    ]);
    if ([history,queue,metrics,sync].some(result => result.error)) throw new Error("Catalog read failed");
    return Response.json({ ...config, defaults, history:history.data, queue:queue.data,
      metrics:{ ...metrics.data, lastSync:sync.data?.[0] || null },
    },{headers:{"Cache-Control":"private, no-store"}});
  } catch {
    return jsonError("Job intelligence information is unavailable.",503);
  }
}

const enrichment = {verify:verifyNextVacancy,translate:translateNextJob,index:indexVacancyEmbeddings};

export async function POST(request) {
  if (!await admin(request)) return jsonError("Administrator sign-in required.",401);
  const schema = z.object({ action:z.enum(["verify","translate","index"]) }).strict();
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Invalid vacancy processing action.",400);
  try {
    return Response.json(await enrichment[parsed.data.action](createSupabaseAdminClient()), {
      headers:{"Cache-Control":"private, no-store"},
    });
  } catch {
    return jsonError("Vacancy processing is temporarily unavailable.",503);
  }
}

export async function PUT(request) {
  const user = await admin(request);
  if (!user) return jsonError("Administrator sign-in required.",401);
  const schema = z.object({ settings:settingsSchema, revision:z.number().int().nonnegative() }).strict();
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(parsed.error.issues[0].message,400);
  const { data, error } = await createSupabaseAdminClient().rpc("set_job_matching_settings",{
    p_settings:parsed.data.settings, p_actor:user.id, p_expected:parsed.data.revision,
  });
  if (error) return jsonError("Could not save the matching configuration.",503);
  if (data === null) return jsonError("Matching settings changed. Reload before saving again.",409);
  return Response.json({ success:true, revision:data });
}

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
    .select("source,source_url,status,expires_at,closed_at,source_content,updated_at").eq("id",id).maybeSingle();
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
  const patch = {
    verification_status:decision, last_verified_at:now.toISOString(), updated_at:now.toISOString(),
    ...(approved ? { original_posted_at:publicationDate, apply_url:link.href, canonical_url:canonicalRecruitmentUrl(link.href) } : {}),
    ...(decision === "expired" ? { status:"expired", closed_at:now.toISOString() } : {}),
    ...(approved && requirements ? { requirements } : {}),
  };
  const { data, error } = await db.rpc("review_job_intelligence",{p_id:id,p_actor:user.id,p_revision:job.updated_at,p_patch:patch,p_note:note});
  if (error) return jsonError("Could not save the vacancy review.",503);
  if (!data) return jsonError("Vacancy changed. Refresh and review again.",409);
  return Response.json({ success:true });
}
