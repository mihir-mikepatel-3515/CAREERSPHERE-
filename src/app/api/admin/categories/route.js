import { z } from "zod";
import { getRequestSessionUser, jsonError } from "@/lib/server/authStore";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const nameSchema = z.string().trim().min(1).max(100);

async function requireAdmin(request) {
  const user = await getRequestSessionUser(request);
  return user?.role === "admin" ? user : null;
}

export async function GET(request) {
  if (!await requireAdmin(request)) return jsonError("Administrator sign-in required.", 401);
  try {
    const supabase = createSupabaseAdminClient();
    const [{ data: categoryRows, error: categoryError }, { data: jobs, error: jobsError }] = await Promise.all([
      supabase.from("job_categories").select("id,name").order("name"),
      supabase.from("jobs").select("category").eq("status", "active").not("category", "is", null).limit(10000),
    ]);
    if (categoryError) throw categoryError;
    if (jobsError) throw jobsError;
    const counts = new Map();
    for (const job of jobs || []) counts.set(job.category, (counts.get(job.category) || 0) + 1);
    return Response.json({ success: true, categories: (categoryRows || []).map((item) => ({
      ...item,
      activeJobs: counts.get(item.name) || 0,
    })) });
  } catch (error) {
    console.error("Admin categories load failed:", error);
    return jsonError("Unable to load Supabase categories. Apply the admin categories migration.", 503);
  }
}

export async function POST(request) {
  if (!await requireAdmin(request)) return jsonError("Administrator sign-in required.", 401);
  const parsed = z.object({ name: nameSchema }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Enter a category name up to 100 characters.", 400);
  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase.from("job_categories").insert({ name: parsed.data.name }).select("id,name").single();
    if (error?.code === "23505") return jsonError("That category already exists.", 409);
    if (error) throw error;
    return Response.json({ success: true, category: { ...data, activeJobs: 0 } }, { status: 201 });
  } catch (error) {
    console.error("Admin category create failed:", error);
    return jsonError("Unable to save this category to Supabase.", 503);
  }
}

export async function DELETE(request) {
  if (!await requireAdmin(request)) return jsonError("Administrator sign-in required.", 401);
  const name = nameSchema.safeParse(new URL(request.url).searchParams.get("name"));
  if (!name.success) return jsonError("Invalid category name.", 400);
  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase.from("job_categories").delete().eq("name", name.data).select("id").maybeSingle();
    if (error) throw error;
    if (!data) return jsonError("Category not found.", 404);
    return Response.json({ success: true });
  } catch (error) {
    console.error("Admin category delete failed:", error);
    return jsonError("Unable to remove this category.", 503);
  }
}
