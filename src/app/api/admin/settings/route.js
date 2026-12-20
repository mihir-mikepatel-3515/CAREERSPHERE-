import { z } from "zod";
import { getRequestSessionUser, getSupabaseAdminClient, jsonError } from "@/lib/server/authStore";
import { enforceRateLimit } from "@/lib/server/rateLimit";

const schema = z.object({
  siteName: z.string().trim().min(1).max(80),
  supportEmail: z.string().trim().email().max(254),
  introduction: z.string().trim().max(600),
}).strict();

export async function PUT(request) {
  const user = await getRequestSessionUser(request);
  if (user?.role !== "admin") return jsonError("Administrator required.", user ? 403 : 401);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return jsonError("JSON required.",415);
  const limited = await enforceRateLimit(request, "contact-settings", { limit: 20, userId: user.id });
  if (limited) return limited;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Check the site name, email and introduction.",400);
  const { siteName, supportEmail, introduction } = parsed.data;
  const db = getSupabaseAdminClient();
  if (!db) return jsonError("Settings unavailable.",503);
  const { error } = await db.from("contact_settings").upsert({
    id: true, site_name: siteName, support_email: supportEmail, introduction,
  });
  if (error) return jsonError("Unable to save contact settings.",503);
  return Response.json({success:true});
}
