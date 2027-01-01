import { z } from "zod";
import { getRequestSessionUser } from "@/lib/server/authStore";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { createClient } from "@/lib/supabase/server";
import { jobSearchQuerySchema,normalizeCandidateSearch } from "@/lib/jobs/search-core.mjs";

const saveSchema = z.object({
  name: z.string().trim().min(1).max(100),
  filters: z.record(z.string(), z.unknown()).default({}),
  searchMode:z.enum(["catalog","candidate"]).default("catalog"),
  frequency: z.enum(["daily", "weekly"]).default("weekly"),
});

function normalizeFilters(raw) {
  const parsed = jobSearchQuerySchema.safeParse(raw || {});
  if (!parsed.success) return null;
  const allowed = ["q", "location", "remote", "jobType", "category", "source", "days", "skills", "salaryMin", "salaryMax", "sort"];
  return Object.fromEntries(allowed.filter((key) => parsed.data[key] !== undefined && parsed.data[key] !== "").map((key) => [key, parsed.data[key]]));
}

export async function GET(request) {
  const user = await getRequestSessionUser(request);
  if (!user) return Response.json({ success: false, message: "Sign in to view saved searches." }, { status: 401 });
  const rateLimited = await enforceRateLimit(request, "saved-search-list", { limit: 60, windowSeconds: 60, userId: user.id });
  if (rateLimited) return rateLimited;
  const supabase = await createClient();
  const { data, error } = await supabase.from("saved_searches").select("id,name,filters,frequency,enabled,search_mode,last_sent_at,next_run_at,created_at")
    .eq("user_id", user.id).order("created_at", { ascending: false });
  if (error) return Response.json({ success: false, message: "Unable to load saved searches." }, { status: 503 });
  return Response.json({ success: true, searches: data || [] },{headers:{"Cache-Control":"private, no-store"}});
}

export async function POST(request) {
  const user = await getRequestSessionUser(request);
  if (!user) return Response.json({ success: false, message: "Sign in to save a search." }, { status: 401 });
  const rateLimited = await enforceRateLimit(request, "saved-search-create", { limit: 20, windowSeconds: 3600, userId: user.id });
  if (rateLimited) return rateLimited;
  const body = saveSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ success: false, message: "Add a name and valid job filters." }, { status: 400 });
  const candidate = body.data.searchMode==="candidate";
  const filters = candidate ? normalizeCandidateSearch(body.data.filters) : normalizeFilters(body.data.filters);
  if (!filters) return Response.json({ success: false, message: "One or more saved search filters are invalid." }, { status: 400 });
  if (!candidate && (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL || !process.env.JOB_ALERT_UNSUBSCRIBE_SECRET)) {
    return Response.json({ success: false, message: "Email alerts are not configured. Set RESEND_API_KEY, RESEND_FROM_EMAIL, and JOB_ALERT_UNSUBSCRIBE_SECRET." }, { status: 503 });
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from("saved_searches").insert({
    user_id: user.id,
    name: body.data.name,
    filters,
    frequency: body.data.frequency,
    search_mode:body.data.searchMode,
    enabled:!candidate,
    next_run_at: new Date().toISOString(),
  }).select("id,name,filters,frequency,enabled,search_mode,last_sent_at,next_run_at,created_at").single();
  if (error?.code === "23505") return Response.json({ success: false, message: "A saved search already uses that name." }, { status: 409 });
  if (error) return Response.json({ success: false, message: "Unable to save this search." }, { status: 503 });
  return Response.json({ success: true, search: data }, { status: 201 });
}
