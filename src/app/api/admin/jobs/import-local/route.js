import { z } from "zod";
import { getRequestSessionUser, jsonError } from "@/lib/server/authStore";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { jobInput, toJobRow } from "@/lib/jobs/admin";

export async function POST(request) {
  const user = await getRequestSessionUser(request);
  if (user?.role !== "admin") return jsonError("Administrator sign-in required.", 401);
  const body = await request.json().catch(() => null);
  const parsed = z.object({
    jobs: z.array(z.record(z.string(), z.unknown())).max(200).default([]),
    categories: z.array(z.string().trim().min(1).max(100)).max(100).default([]),
  }).safeParse(body);
  if (!parsed.success) return jsonError("Invalid saved admin data.", 400);

  const jobs = [];
  let skipped = 0;
  for (const legacy of parsed.data.jobs) {
    const normalized = jobInput.safeParse({
      title: legacy.title,
      company: legacy.company,
      location: legacy.location,
      country: legacy.country || "",
      category: legacy.category || "Other",
      workMode: legacy.workMode || "On-site",
      employmentType: String(legacy.employmentType || "full-time").toLowerCase(),
      salaryMin: legacy.salaryMin ?? null,
      salaryMax: legacy.salaryMax ?? null,
      currency: legacy.currency || "INR",
      skills: Array.isArray(legacy.skills) ? legacy.skills : [],
      description: legacy.description || "",
      sourceUrl: legacy.sourceUrl || "",
    });
    if (!normalized.success || (normalized.data.salaryMin != null && normalized.data.salaryMax != null && normalized.data.salaryMax < normalized.data.salaryMin)) {
      skipped += 1;
      continue;
    }
    jobs.push(toJobRow(normalized.data, String(legacy.id || "legacy-" + (jobs.length + 1))));
  }

  try {
    const supabase = createSupabaseAdminClient();
    if (jobs.length) {
      const { error } = await supabase.from("jobs").upsert(jobs, { onConflict: "source,external_id" });
      if (error) throw error;
    }
    const categories = Array.from(new Set(parsed.data.categories.map((name) => name.trim()).filter(Boolean)))
      .map((name) => ({ name }));
    if (categories.length) {
      const { error } = await supabase.from("job_categories").upsert(categories, { onConflict: "name", ignoreDuplicates: true });
      if (error) throw error;
    }
    return Response.json({ success: true, importedJobs: jobs.length, importedCategories: categories.length, skipped });
  } catch (error) {
    console.error("Legacy admin data migration failed:", error);
    return jsonError("Unable to transfer the saved admin listings to Supabase. Existing browser data is still intact.", 503);
  }
}
