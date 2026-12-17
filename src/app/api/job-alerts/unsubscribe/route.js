import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { verifyJobAlertUnsubscribeToken } from "@/lib/jobs/alert-token.mjs";

function getToken(request) {
  return new URL(request.url).searchParams.get("token") || "";
}

export async function GET(request) {
  const token = getToken(request);
  if (!verifyJobAlertUnsubscribeToken(token)) return new Response("This unsubscribe link is invalid or expired.", { status: 400 });
  const safeToken = token.replace(/[^a-zA-Z0-9_.-]/g, "");
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Unsubscribe from job alerts</title><body style="font-family:system-ui,sans-serif;max-width:560px;margin:80px auto;padding:24px"><h1>Unsubscribe from job alerts?</h1><p>This will turn off email alerts for the saved search connected to this link.</p><form method="post"><input type="hidden" name="token" value="${safeToken}"><button type="submit">Unsubscribe</button></form></body></html>`, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

export async function POST(request) {
  const queryToken = getToken(request);
  const form = await request.formData().catch(() => null);
  const token = queryToken || String(form?.get("token") || "");
  const verified = verifyJobAlertUnsubscribeToken(token);
  if (!verified) return Response.json({ success: false, message: "This unsubscribe link is invalid or expired." }, { status: 400 });
  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase.from("saved_searches").update({ enabled: false, updated_at: new Date().toISOString() })
      .eq("id", verified.searchId).eq("user_id", verified.userId).select("id").maybeSingle();
    if (error) throw error;
    if (!data) return Response.json({ success: true, message: "This saved search is already removed or disabled." });
    return Response.json({ success: true, message: "You have been unsubscribed from this job alert." });
  } catch (error) {
    console.error("Job alert unsubscribe failed:", error?.message || "unknown error");
    return Response.json({ success: false, message: "Unable to unsubscribe right now." }, { status: 503 });
  }
}
