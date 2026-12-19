import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getRequestSessionUser, jsonError } from "@/lib/server/authStore";
import { enforceRateLimit } from "@/lib/server/rateLimit";

const action = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("support"), id: z.string().uuid(), state: z.enum(["open","reviewing","resolved"]), note: z.string().trim().max(2000) }),
  z.object({ kind: z.literal("draft"), title: z.string().trim().min(2).max(100), body: z.string().trim().min(2).max(1500) }),
  z.object({ kind: z.literal("publish"), id: z.string().uuid(), published: z.boolean() }),
]);
const noStore = { headers: { "Cache-Control": "private, no-store" } };

export async function GET(request) {
  const user = await getRequestSessionUser(request);
  if (user?.role !== "admin") return jsonError("Administrator required.", user ? 403 : 401);
  const db = createSupabaseAdminClient();
  const [stats, tickets, updates, log, sync] = await Promise.all([
    db.rpc("platform_overview"),
    db.from("support_requests").select("*").order("created_at",{ascending:false}).limit(100),
    db.from("studio_updates").select("*").order("created_at",{ascending:false}).limit(100),
    db.from("operations_log").select("*").order("created_at",{ascending:false}).limit(100),
    db.from("sync_logs").select("provider,status,created_at,fetched,inserted,failed").order("created_at",{ascending:false}).limit(50),
  ]);
  if ([stats,tickets,updates,log,sync].some(result => result.error)) return jsonError("Could not load operations. Check database migrations.",503);
  return Response.json({ stats: stats.data, tickets: tickets.data, updates: updates.data, log: log.data, sync: sync.data }, noStore);
}

export async function POST(request) {
  const user = await getRequestSessionUser(request);
  if (user?.role !== "admin") return jsonError("Administrator required.", user ? 403 : 401);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return jsonError("JSON required.",415);
  const limited = await enforceRateLimit(request, "ops", { limit: 40, userId:user.id });
  if (limited) return limited;
  const result = action.safeParse(await request.json().catch(() => null));
  if (!result.success) return jsonError("Check the request fields.",400);
  const input = result.data;
  const db = createSupabaseAdminClient();
  const change = input.kind === "support"
    ? db.from("support_requests").update({state:input.state,note:input.note,updated_at:new Date().toISOString()}).eq("id",input.id)
    : input.kind === "draft"
      ? db.from("studio_updates").insert({title:input.title,body:input.body})
      : db.from("studio_updates").update({published:input.published}).eq("id",input.id);
  const { data, error } = await change.select("id").single();
  if (error) return jsonError("Unable to save. Refresh and retry.",409);
  const { error: auditError } = await db.from("operations_log").insert({
    actor:user.id, target:data.id, action:input.kind === "support" ? "Ticket: " + input.state :
      input.kind === "draft" ? "Draft created" : input.published ? "Published" : "Unpublished",
  });
  if (auditError) return jsonError("Change saved. Audit write failed. Refresh before continuing.",503);
  return Response.json({success:true}, noStore);
}
