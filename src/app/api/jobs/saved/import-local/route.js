import { z } from "zod";
import { getRequestSessionUser } from "@/lib/server/authStore";
import { createClient } from "@/lib/supabase/server";

export async function POST(request) {
  const user = await getRequestSessionUser(request);
  if (!user) return Response.json({ success: false, message: "Sign in required." }, { status: 401 });
  const parsed = z.object({ ids: z.array(z.string().min(1).max(300)).max(1000) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ success: false, message: "Invalid saved job records." }, { status: 400 });
  try {
    const supabase = await createClient();
    const ids = parsed.data.ids;
    const uuidIds = ids.filter((id) => z.string().uuid().safeParse(id).success);
    const externalIds = ids.filter((id) => !uuidIds.includes(id));
    const matches = [];
    if (uuidIds.length) {
      const { data, error } = await supabase.from("jobs").select("id").in("id", uuidIds).eq("status", "active");
      if (error) throw error;
      matches.push(...(data || []).map((row) => row.id));
    }
    if (externalIds.length) {
      const { data, error } = await supabase.from("jobs").select("id").in("external_id", externalIds).eq("status", "active");
      if (error) throw error;
      matches.push(...(data || []).map((row) => row.id));
    }
    const rows = Array.from(new Set(matches)).map((jobId) => ({ user_id: user.id, job_id: jobId }));
    if (rows.length) {
      const { error } = await supabase.from("saved_jobs").upsert(rows, { onConflict: "user_id,job_id", ignoreDuplicates: true });
      if (error) throw error;
    }
    return Response.json({ success: true, imported: rows.length, skipped: ids.length - rows.length });
  } catch (error) {
    console.error("Local saved jobs transfer failed:", error);
    return Response.json({ success: false, message: "Unable to move saved jobs to Supabase. The local records remain in this browser." }, { status: 503 });
  }
}
