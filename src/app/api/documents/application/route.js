import { NextResponse } from "next/server";
import { chromium } from "playwright-core";
import { createClient } from "@/lib/supabase/server";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { jsonError } from "@/lib/server/authStore";
import { buildApplicationPacketDocxBytes, DOCX_MIME } from "@/lib/exportDocx.mjs";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeName(value) {
  return String(value || "application")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "application";
}

function buildApplicationHtml({ application, profile, attachedResume, attachedLetter }) {
  const personal = profile?.personalInfo || {};
  const title = application.jobTitle || application.title || "Job Application";
  const rows = [
    ["Candidate", personal.fullName],
    ["Application ID", application.id],
    ["Company", application.company],
    ["Location", application.location],
    ["Status", application.status],
    ["Saved Date", application.createdAt || application.savedAt],
    ["Applied Date", application.appliedAt],
    ["Last Updated", application.updatedAt],
    ["Job URL", application.jobUrl || application.applyUrl],
  ].filter(([, v]) => Boolean(v));

  const resSummary = attachedResume?.snapshot?.professionalSummary || attachedResume?.customization?.summary || "";
  const letterText = attachedLetter ? [attachedLetter.opening, attachedLetter.body, attachedLetter.closing].filter(Boolean).join("\n\n") : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 0; padding: 36px 40px; line-height: 1.5; font-size: 13px; }
  h1 { margin: 0 0 4px; font-size: 24px; }
  .sub { color: #1e3a8a; font-weight: 600; margin-bottom: 18px; }
  h2 { font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; color: #1e3a8a; border-bottom: 1.5px solid #cbd5e1; padding-bottom: 4px; margin: 20px 0 8px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
  td { padding: 5px 8px 5px 0; vertical-align: top; border-bottom: 1px solid #f1f5f9; }
  td.k { width: 160px; font-weight: 600; color: #475569; }
  p { margin: 0 0 8px; white-space: pre-wrap; }
  @page { size: A4; margin: 12mm; }
</style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  <div class="sub">${escapeHtml([application.company, application.location, application.employmentType].filter(Boolean).join(" · ") || "Application Packet")}</div>
  <h2>Application Details</h2>
  <table>${rows.map(([k, v]) => `<tr><td class="k">${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`).join("")}</table>
  ${application.description ? `<h2>Job Description</h2><p>${escapeHtml(application.description)}</p>` : ""}
  ${application.notes ? `<h2>Application Notes</h2><p>${escapeHtml(application.notes)}</p>` : ""}
  ${attachedResume ? `<h2>Appendix A — Attached Resume</h2><p><strong>${escapeHtml(attachedResume.title || "Resume")}</strong></p>${resSummary ? `<p>${escapeHtml(resSummary)}</p>` : ""}` : ""}
  ${letterText ? `<h2>Appendix B — Attached Cover Letter</h2><p>${escapeHtml(letterText)}</p>` : ""}
</body>
</html>`;
}

export async function POST(request) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return jsonError("Please sign in.", 401);

  const limited = await enforceRateLimit(request, "application-export", {
    userId: user.id,
    limit: 15,
    windowSeconds: 60,
  });
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  const format = body?.format === "pdf" ? "pdf" : body?.format === "docx" ? "docx" : "";
  if (!id || !format) {
    return jsonError("Provide a valid application ID and format (pdf or docx).", 400);
  }

  const profileKey = `careersphere-profile-${user.id}`;
  const resumesKey = `careersphere-resumes-${user.id}`;
  const lettersKey = `careersphere-cover-letters-${user.id}`;

  const [appRes, userDataRes] = await Promise.all([
    db.from("applications").select("*").eq("user_id", user.id).eq("id", id).maybeSingle(),
    db.from("user_data").select("data_key,data").eq("user_id", user.id).in("data_key", [profileKey, resumesKey, lettersKey]),
  ]);

  const application = appRes?.data || (body?.snapshot && body.snapshot.id === id ? body.snapshot : null);
  if (!application) {
    return jsonError("Application not found.", 404);
  }

  const rows = userDataRes?.data || [];
  const profile = rows.find((r) => r.data_key === profileKey)?.data || {};
  const resumes = rows.find((r) => r.data_key === resumesKey)?.data?.resumes || [];
  const letters = rows.find((r) => r.data_key === lettersKey)?.data?.coverLetters || [];

  const normalizedApp = {
    id: application.id,
    jobTitle: application.job_title || application.jobTitle || application.title || "Job Application",
    company: application.company || application.company_name || "",
    location: application.location || "",
    employmentType: application.employment_type || application.employmentType || "",
    status: application.status || "",
    createdAt: application.created_at || application.createdAt || "",
    appliedAt: application.applied_at || application.appliedAt || "",
    updatedAt: application.updated_at || application.updatedAt || "",
    jobUrl: application.job_url || application.jobUrl || application.apply_url || "",
    description: application.description || application.job_description || "",
    notes: application.notes || "",
  };

  const attachedResume = application.resume_id || application.resumeId
    ? resumes.find((r) => r?.id === (application.resume_id || application.resumeId)) || null
    : null;
  const attachedLetter = application.cover_letter_id || application.coverLetterId
    ? letters.find((l) => l?.id === (application.cover_letter_id || application.coverLetterId)) || null
    : null;

  const baseName = `${safeName(normalizedApp.jobTitle)}-application`;

  if (format === "docx") {
    const bytes = buildApplicationPacketDocxBytes({
      application: normalizedApp,
      profile,
      attachedResume,
      attachedLetter,
    });
    return new Response(bytes, {
      headers: {
        "Content-Type": DOCX_MIME,
        "Content-Disposition": `attachment; filename="${baseName}.docx"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  }

  let browser;
  try {
    browser = await chromium.launch({ channel: "chrome", headless: true });
    const page = await browser.newPage({ serviceWorkers: "block" });
    await page.setContent(
      buildApplicationHtml({ application: normalizedApp, profile, attachedResume, attachedLetter }),
      { waitUntil: "domcontentloaded" }
    );
    const pdf = await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true });
    return new Response(pdf, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${baseName}.pdf"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Application PDF export failed:", error?.message);
    return NextResponse.json({ error: "Could not generate application PDF." }, { status: 503 });
  } finally {
    await browser?.close();
  }
}
