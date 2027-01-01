import { z } from "zod";
import { getRequestSessionUser } from "@/lib/server/authStore";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { createClient } from "@/lib/supabase/server";

const idSchema = z.string().uuid();
const updateSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  frequency: z.enum(["daily", "weekly"]).optional(),
  enabled: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0);

export async function PATCH(request, { params }) {
  const user = await getRequestSessionUser(request);
  if (!user) return Response.json({ success: false, message: "Sign in to update saved searches." }, { status: 401 });
  const rateLimited = await enforceRateLimit(request, "saved-search-update", { limit: 30, windowSeconds: 3600, userId: user.id });
  if (rateLimited) return rateLimited;
  const id = idSchema.safeParse((await params).searchId);
  const body = updateSchema.safeParse(await request.json().catch(() => null));
  if (!id.success || !body.success) return Response.json({ success: false, message: "Invalid saved search update." }, { status: 400 });
  const update = { ...body.data, updated_at: new Date().toISOString() };
  if (body.data.enabled === true) update.next_run_at = new Date().toISOString();
  if (body.data.frequency) update.next_run_at = new Date(Date.now() + (body.data.frequency === "daily" ? 86400000 : 7 * 86400000)).toISOString();
  const supabase = await createClient();
  const { data, error } = await supabase.from("saved_searches").update(update).eq("id", id.data).eq("user_id", user.id)
    .select("id,name,filters,frequency,enabled,search_mode,last_sent_at,next_run_at,created_at").maybeSingle();
  if (error?.code==="23514") return Response.json({success:false,message:"Email digests are available for catalog alerts."},{status:409});
  if (error) return Response.json({ success: false, message: "Unable to update this saved search." }, { status: 503 });
  if (!data) return Response.json({ success: false, message: "Saved search not found." }, { status: 404 });
  return Response.json({ success: true, search: data });
}

export async function DELETE(request, { params }) {
  const user = await getRequestSessionUser(request);
  if (!user) return Response.json({ success: false, message: "Sign in to remove saved searches." }, { status: 401 });
  const rateLimited = await enforceRateLimit(request, "saved-search-delete", { limit: 30, windowSeconds: 3600, userId: user.id });
  if (rateLimited) return rateLimited;
  const id = idSchema.safeParse((await params).searchId);
  if (!id.success) return Response.json({ success: false, message: "Invalid saved search." }, { status: 400 });
  const supabase = await createClient();
  const { data, error } = await supabase.from("saved_searches").delete().eq("id", id.data).eq("user_id", user.id).select("id").maybeSingle();
  if (error) return Response.json({ success: false, message: "Unable to delete this saved search." }, { status: 503 });
  if (!data) return Response.json({ success: false, message: "Saved search not found." }, { status: 404 });
  return Response.json({ success: true });
}
