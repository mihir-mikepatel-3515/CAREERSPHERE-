import { z } from "zod";
import { getRequestSessionUser } from "@/lib/server/authStore";
import { createClient } from "@/lib/supabase/server";

function mapJob(row) {
  if (!row) return null;
  const location = row.location_text || [row.city, row.state, row.country].filter(Boolean).join(", ") || "Location not specified";
  return {
    id: row.id,
    _id: row.id,
    title: row.title,
    company: row.company,
    companyLogo: row.company_logo || "",
    location,
    city: row.city || "",
    state: row.state || "",
    country: row.country || "",
    category: row.category || "Other",
    remote: Boolean(row.remote),
    workMode: row.remote ? "Remote" : "On-site",
    jobType: row.job_type,
    employmentType: row.job_type,
    skills: row.skills || [],
    description: row.snippet || "",
    salaryMin: row.salary_min,
    salaryMax: row.salary_max,
    currency: row.currency || "",
    salary: row.salary_min || row.salary_max ? `${row.currency || ""} ${row.salary_min ?? ""}${row.salary_max ? ` – ${row.salary_max}` : ""}`.trim() : "Salary not specified",
    postedAt: row.posted_at,
    source: row.source,
    sourceName: row.source_name,
    sourceUrl: row.source_url || "",
    applyUrl: row.apply_url || row.source_url || "",
  };
}

export async function GET(request) {
  const user = await getRequestSessionUser(request);
  if (!user) return Response.json({ success: false, message: "Sign in required." }, { status: 401 });
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("saved_jobs").select("job_id,created_at,job:jobs(*)")
      .eq("user_id", user.id).order("created_at", { ascending: false });
    if (error) throw error;
    const jobs = (data || []).map((row) =>
      row.job
        ? { ...mapJob(row.job), createdAt: row.created_at }
        : {
            id: row.job_id,
            _id: row.job_id,
            title: "Job listing no longer available",
            company: "Unavailable",
            location: "Listing removed or expired",
            workMode: "",
            employmentType: "",
            salary: "",
            sourceName: "",
            expired: true,
            createdAt: row.created_at,
          }
    );
    return Response.json({ success: true, jobs });
  } catch (error) {
    console.error("Saved jobs load failed:", error);
    return Response.json({ success: false, message: "Unable to load saved jobs." }, { status: 503 });
  }
}

export async function POST(request) {
  const user = await getRequestSessionUser(request);
  if (!user) return Response.json({ success: false, message: "Sign in to save jobs." }, { status: 401 });
  const parsed = z.object({ jobId: z.string().uuid() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ success: false, message: "Invalid job listing." }, { status: 400 });
  try {
    const supabase = await createClient();
    const { error } = await supabase.from("saved_jobs").insert({ user_id: user.id, job_id: parsed.data.jobId });
    if (error?.code === "23505") return Response.json({ success: true, saved: true });
    if (error) throw error;
    return Response.json({ success: true, saved: true }, { status: 201 });
  } catch (error) {
    console.error("Save job failed:", error);
    return Response.json({ success: false, message: "Unable to save this job." }, { status: 503 });
  }
}

export async function DELETE(request) {
  const user = await getRequestSessionUser(request);
  if (!user) return Response.json({ success: false, message: "Sign in required." }, { status: 401 });
  const parsed = z.string().uuid().safeParse(new URL(request.url).searchParams.get("jobId"));
  if (!parsed.success) return Response.json({ success: false, message: "Invalid job listing." }, { status: 400 });
  try {
    const supabase = await createClient();
    const { error } = await supabase.from("saved_jobs").delete().eq("user_id", user.id).eq("job_id", parsed.data);
    if (error) throw error;
    return Response.json({ success: true, saved: false });
  } catch (error) {
    console.error("Remove saved job failed:", error);
    return Response.json({ success: false, message: "Unable to remove this saved job." }, { status: 503 });
  }
}
