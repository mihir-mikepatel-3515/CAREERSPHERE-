import { z } from "zod";
import { getRequestSessionUser, jsonError } from "@/lib/server/authStore";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { jobInput, mapAdminJob, toJobRow } from "@/lib/jobs/admin";

async function requireAdmin(request) {
  const user = await getRequestSessionUser(request);
  return user?.role === "admin" ? user : null;
}
export async function GET(request) {
  if (!await requireAdmin(request)) return jsonError("Administrator sign-in required.", 401);
  try {
    const params = new URL(request.url).searchParams;
    const page = Number(params.get("page") || 1);
    if (!Number.isSafeInteger(page) || page < 1 || page > 100000) return jsonError("Invalid page.",400);
    const search = params.get("q")?.trim().slice(0,100);
    const status = params.get("status");
    if (status && !["active","expired","hidden"].includes(status)) return jsonError("Invalid status.",400);
    const pageSize = 40;
    const id = new URL(request.url).searchParams.get("id");
    const supabase = createSupabaseAdminClient();
    let query = supabase.from("jobs").select("*",{count:"exact"}).order("updated_at", { ascending: false })
      .order("id").range((page-1)*pageSize,page*pageSize-1);
    if (status) query = query.eq("status",status);
    if (id) {
      const parsedId = z.string().uuid().safeParse(id);
      if (!parsedId.success) return jsonError("Invalid job ID.", 400);
      query = supabase.from("jobs").select("*").eq("id", parsedId.data).limit(1);
    }
    if (search) {
      const safe = search.replace(/[^\p{L}\p{N}\s-]/gu, " ").trim();
      if (safe) query = query.or(`title.ilike.%${safe}%,company.ilike.%${safe}%,category.ilike.%${safe}%,source_name.ilike.%${safe}%,location_text.ilike.%${safe}%`);
    }
    const { data, error, count } = await query;
    if (error) throw error;
    return Response.json({ success:true, jobs:(data || []).map(mapAdminJob),
      total:count ?? data.length, hasMore:page*pageSize < count },{headers:{"Cache-Control":"private, no-store"}});
  } catch (error) {
    console.error("Admin jobs load failed:", error);
    return jsonError("Unable to load Supabase job listings. Apply the database migrations and verify the server key.", 503);
  }
}

export async function POST(request) {
  if (!await requireAdmin(request)) return jsonError("Administrator sign-in required.", 401);
  const parsed = jobInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid job listing.", 400);
  if (parsed.data.salaryMin != null && parsed.data.salaryMax != null && parsed.data.salaryMax < parsed.data.salaryMin) {
    return jsonError("Maximum salary must be at least the minimum salary.", 400);
  }
  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase.from("jobs").insert(toJobRow(parsed.data)).select("*").single();
    if (error) throw error;
    return Response.json({ success: true, job: mapAdminJob(data) }, { status: 201 });
  } catch (error) {
    console.error("Admin job create failed:", error);
    return jsonError("Unable to publish this job to Supabase.", 503);
  }
}

export async function PATCH(request) {
  if (!await requireAdmin(request)) return jsonError("Administrator sign-in required.", 401);
  const body = await request.json().catch(() => null);
  const id = z.string().uuid().safeParse(body?.id);
  if (!id.success) return jsonError("Invalid job ID.", 400);
  try {
    const supabase = createSupabaseAdminClient();
    let update;
    if (body.action === "visibility") {
      const status = z.enum(["active", "hidden"]).safeParse(body.status);
      if (!status.success) return jsonError("Invalid job visibility.", 400);
      update = { status: status.data, updated_at: new Date().toISOString() };
    } else if (body.action === "feature") {
      const featured = z.boolean().safeParse(body.featured);
      if (!featured.success) return jsonError("Invalid featured setting.", 400);
      update = { featured: featured.data, updated_at: new Date().toISOString() };
    } else {
      const parsed = jobInput.safeParse(body.job);
      if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid job listing.", 400);
      if (parsed.data.salaryMin != null && parsed.data.salaryMax != null && parsed.data.salaryMax < parsed.data.salaryMin) {
        return jsonError("Maximum salary must be at least the minimum salary.", 400);
      }
      update = toJobRow(parsed.data, undefined);
      delete update.source;
      delete update.source_name;
      delete update.external_id;
      delete update.status;
    }
    let query = supabase.from("jobs").update(update).eq("id", id.data);
    if (!body.action) query = query.eq("source", "careersphere");
    const { data, error } = await query.select("*").maybeSingle();
    if (error) throw error;
    if (!data) return jsonError("Only manually posted CareerSphere listings can be edited.", 404);
    return Response.json({ success: true, job: mapAdminJob(data) });
  } catch (error) {
    console.error("Admin job update failed:", error);
    return jsonError("Unable to update this Supabase job listing.", 503);
  }
}

export async function DELETE(request) {
  if (!await requireAdmin(request)) return jsonError("Administrator sign-in required.", 401);
  const id = z.string().uuid().safeParse(new URL(request.url).searchParams.get("id"));
  if (!id.success) return jsonError("Invalid job ID.", 400);
  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase.from("jobs").delete().eq("id", id.data).select("id").maybeSingle();
    if (error) throw error;
    if (!data) return jsonError("Job listing not found.", 404);
    return Response.json({ success: true });
  } catch (error) {
    console.error("Admin job delete failed:", error);
    return jsonError("Unable to delete this job listing.", 503);
  }
}
