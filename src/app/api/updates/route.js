import { getRequestSessionUser, jsonError } from "@/lib/server/authStore";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  if (!await getRequestSessionUser()) return jsonError("Sign in first.", 401);
  const db = await createClient();
  const {data,error} = await db.from("studio_updates").select("id,title,body")
    .eq("published",true).order("created_at",{ascending:false}).limit(10);
  if (error) return jsonError("Updates unavailable.",503);
  return Response.json(data,{headers:{"Cache-Control":"private, no-store"}});
}
