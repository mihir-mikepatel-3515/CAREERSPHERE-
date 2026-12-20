import { connection } from "next/server";
import { getSupabaseAdminClient, jsonError } from "@/lib/server/authStore";

export async function GET() {
  await connection();
  const db = getSupabaseAdminClient();
  if (!db) return jsonError("Settings unavailable.",503);
  const {data,error} = await db.from("contact_settings")
    .select("siteName:site_name,supportEmail:support_email,introduction").maybeSingle();
  if (error) return jsonError("Settings unavailable.",503);
  return Response.json({settings:data}, {headers:{"Cache-Control":"no-store"}});
}
