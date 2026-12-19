import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { jsonError } from "@/lib/server/authStore";

const ticket = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  topic: z.string().trim().min(1).max(100),
  message: z.string().trim().min(10).max(4000),
}).strict();

export async function POST(request) {
  const limited = await enforceRateLimit(request, "contact", { limit: 5, windowSeconds: 600 });
  if (limited) return limited;
  if (!request.headers.get("content-type")?.startsWith("application/json")) return jsonError("JSON required.", 415);
  const result = ticket.safeParse(await request.json().catch(() => null));
  if (!result.success) return jsonError("Check your details and enter 10–4000 characters.", 400);
  const { error } = await createSupabaseAdminClient().from("support_requests").insert(result.data);
  if (error) return jsonError("We could not save your request. Please retry.", 503);
  return Response.json({ success: true }, { status: 201 });
}
