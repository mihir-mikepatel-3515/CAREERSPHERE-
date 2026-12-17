import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { buildSearchRpcArgs } from "@/lib/jobs/search-core.mjs";
import { createJobAlertUnsubscribeToken } from "@/lib/jobs/alert-token.mjs";

export const maxDuration = 60;

function authorized(request) {
  const secret = process.env.CRON_SECRET;
  const provided = request.headers.get("x-cron-secret") || request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  return Boolean(secret && provided === secret);
}

function escapeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

function safeJobUrl(value, fallback) {
  try {
    const parsed = new URL(value || fallback, fallback);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.toString() : fallback;
  } catch {
    return fallback;
  }
}

async function sendDigest({ userEmail, search, jobs, origin }) {
  if (!jobs.length) return { sent: false, skipped: true };
  const token = createJobAlertUnsubscribeToken(search.id, search.user_id);
  const unsubscribeUrl = new URL(`/api/job-alerts/unsubscribe?token=${encodeURIComponent(token)}`, origin).toString();
  const rows = jobs.map((job) => `<li style="margin:0 0 18px"><a href="${escapeHtml(safeJobUrl(job.source_url, `${origin}/jobs/${job.id}`))}"><strong>${escapeHtml(job.title)}</strong></a><br>${escapeHtml(job.company)} · ${escapeHtml(job.location_text || [job.city, job.state, job.country].filter(Boolean).join(", "))}<br><small>${escapeHtml(job.source_name || job.source)}</small></li>`).join("");
  const html = `<main style="font:16px/1.5 Arial,sans-serif;color:#172033;max-width:680px;margin:auto"><h1>New jobs for ${escapeHtml(search.name)}</h1><p>Here are current listings that match your saved search.</p><ul style="padding-left:20px">${rows}</ul><p><a href="${escapeHtml(`${origin}/jobs`)}">Browse more jobs</a></p><hr><p style="font-size:12px;color:#596579">You can <a href="${escapeHtml(unsubscribeUrl)}">unsubscribe from this job alert</a> or manage alerts in your CareerSphere account.</p></main>`;
  const text = [`New jobs for ${search.name}`, ...jobs.map((job) => `${job.title} — ${job.company} (${job.location_text || job.country || "See listing"}) ${safeJobUrl(job.source_url, `${origin}/jobs/${job.id}`)}`), `Unsubscribe: ${unsubscribeUrl}`].join("\n\n");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: process.env.RESEND_FROM_EMAIL,
      to: [userEmail],
      subject: `New jobs for ${search.name}`,
      html,
      text,
      headers: {
        "List-Unsubscribe": `<${unsubscribeUrl}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    }),
  });
  if (!response.ok) throw new Error(`Resend returned ${response.status}.`);
  return { sent: true };
}

async function processQueue(request) {
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL || !process.env.JOB_ALERT_UNSUBSCRIBE_SECRET) {
    throw new Error("Configure Resend and the job alert unsubscribe secret before processing alerts.");
  }
  const supabase = createSupabaseAdminClient();
  const queuedCount = await supabase.rpc("enqueue_due_job_alerts", { p_limit: 100 });
  if (queuedCount.error) throw queuedCount.error;
  const { data: claimed, error: claimError } = await supabase.rpc("claim_due_job_alerts", { p_limit: 20 });
  if (claimError) throw claimError;
  const origin = process.env.CAREERSPHERE_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
  const results = [];

  for (const task of claimed || []) {
    try {
      const { data: search, error: searchError } = await supabase.from("saved_searches").select("id,user_id,name,filters,enabled,last_sent_at")
        .eq("id", task.saved_search_id).maybeSingle();
      if (searchError) throw searchError;
      if (!search || !search.enabled) {
        await supabase.from("job_alert_queue").update({ status: "complete", updated_at: new Date().toISOString() }).eq("id", task.id);
        continue;
      }
      const { data: account, error: accountError } = await supabase.auth.admin.getUserById(search.user_id);
      if (accountError) throw accountError;
      const email = account?.user?.email;
      if (!email) throw new Error("The saved search owner has no email address.");
      const { data: searchData, error: searchErrorRpc } = await supabase.rpc("search_jobs", buildSearchRpcArgs({ ...search.filters, sort: "newest" }, null, 10));
      if (searchErrorRpc) throw searchErrorRpc;
      const jobs = (searchData?.jobs || []).filter((job) => new Date(job.posted_at).getTime() > new Date(search.last_sent_at || 0).getTime());
      const delivery = await sendDigest({ userEmail: email, search, jobs, origin });
      await supabase.from("saved_searches").update({ last_sent_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", search.id);
      await supabase.from("job_alert_queue").update({ status: "complete", last_error: null, updated_at: new Date().toISOString() }).eq("id", task.id);
      results.push({ id: task.id, sent: delivery.sent, skipped: delivery.skipped || false });
    } catch (error) {
      const attempts = Number(task.attempts) || 1;
      const retry = attempts < 5;
      const waitSeconds = Math.min(3600, 60 * (2 ** Math.max(0, attempts - 1)));
      await supabase.from("job_alert_queue").update({
        status: retry ? "queued" : "failed",
        last_error: String(error?.message || error).slice(0, 1000),
        run_after: new Date(Date.now() + waitSeconds * 1000).toISOString(),
        updated_at: new Date().toISOString(),
      }).eq("id", task.id);
      results.push({ id: task.id, failed: true, retry });
    }
  }
  return { enqueued: queuedCount.data, claimed: (claimed || []).length, results, completedAt: new Date().toISOString() };
}

export async function GET(request) {
  if (!process.env.CRON_SECRET) return Response.json({ success: false, message: "CRON_SECRET is not configured." }, { status: 503 });
  if (!authorized(request)) return Response.json({ success: false, message: "Unauthorized." }, { status: 401 });
  try {
    return Response.json({ success: true, ...(await processQueue(request)) });
  } catch (error) {
    console.error("Job alert digest failed:", error?.message || "unknown error");
    return Response.json({ success: false, message: "Job alerts are temporarily unavailable." }, { status: 503 });
  }
}
