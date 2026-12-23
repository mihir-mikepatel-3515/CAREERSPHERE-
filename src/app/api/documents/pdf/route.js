import { chromium } from "playwright-core";
import { createClient } from "@/lib/supabase/server";
import { profileProgress } from "@/lib/profileProgress.mjs";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { jsonError } from "@/lib/server/authStore";

const origin = "http://localhost:3001";

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildCoverLetterHtml(letter, profile) {
  const info = profile?.personalInfo || {};
  const senderName = escapeHtml(letter.senderName || info.fullName || "");
  const senderEmail = escapeHtml(letter.senderEmail || info.email || "");
  const senderPhone = escapeHtml(letter.senderPhone || info.mobile || "");
  const senderLocation = escapeHtml(letter.senderLocation || info.city || info.location || "");
  const dateText = escapeHtml(letter.date || new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }));
  const recipient = escapeHtml(letter.hiringManager || "Hiring Manager");
  const company = escapeHtml(letter.companyName || "");
  const role = escapeHtml(letter.jobTitle || "");
  const paragraphs = String(letter.body || "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br/>")}</p>`)
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  @page { size: A4; margin: 22mm 20mm; }
  body { font-family: Georgia, "Times New Roman", serif; color: #111827; background: #ffffff; margin: 0; line-height: 1.65; font-size: 11.5pt; }
  header { border-bottom: 2px solid #2563eb; padding-bottom: 12px; margin-bottom: 22px; }
  h1 { margin: 0 0 4px; font-size: 20pt; color: #0f172a; font-family: system-ui, -apple-system, sans-serif; }
  .meta { font-size: 10pt; color: #475569; font-family: system-ui, -apple-system, sans-serif; }
  .date { margin-bottom: 16px; color: #334155; }
  .recipient { margin-bottom: 18px; }
  .subject { font-weight: 700; margin-bottom: 16px; color: #0f172a; }
  p { margin: 0 0 12px; }
</style>
</head>
<body>
  <header>
    <h1>${senderName || "Cover Letter"}</h1>
    <div class="meta">${[senderEmail, senderPhone, senderLocation].filter(Boolean).join(" · ")}</div>
  </header>
  <div class="date">${dateText}</div>
  <div class="recipient">
    <div><strong>${recipient}</strong></div>
    ${company ? `<div>${company}</div>` : ""}
  </div>
  ${role ? `<div class="subject">Re: Application for ${role}</div>` : ""}
  <main>${paragraphs}</main>
</body>
</html>`;
}

export async function POST(request) {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321" ||
      process.env.NEXT_PUBLIC_APP_URL !== origin || process.env.VERCEL) {
    return jsonError("Local PDF rendering is unavailable. Use Print to save a PDF.", 503);
  }
  if (request.headers.get("origin") !== origin || !request.headers.get("content-type")?.startsWith("application/json")) {
    return jsonError("Invalid export request.", 403);
  }
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return jsonError("Please sign in.", 401);
  const limited = await enforceRateLimit(request, "document-pdf", { userId: user.id, limit: 12, windowSeconds: 60 });
  if (limited) return limited;
  const { id, type = "resume" } = await request.json().catch(() => ({})) || {};
  if (!id || typeof id !== "string") return jsonError("Choose a saved document.", 400);

  const profileKey = "careersphere-profile-" + user.id;
  const docsKey = type === "cover-letter"
    ? "careersphere-cover-letters-" + user.id
    : "careersphere-resumes-" + user.id;

  const { data, error } = await db.from("user_data").select("data_key,data")
    .eq("user_id", user.id).in("data_key", [profileKey, docsKey]);
  if (error) return jsonError("Unable to load the saved document.", 503);
  const profile = data.find(row => row.data_key === profileKey)?.data;
  if (!profileProgress(profile).resumeUnlocked) return jsonError("Please complete at least 50% of your profile to continue.", 403);

  const rawData = data.find(row => row.data_key === docsKey)?.data;
  const list = type === "cover-letter"
    ? (Array.isArray(rawData?.coverLetters) ? rawData.coverLetters : Array.isArray(rawData) ? rawData : [])
    : rawData?.resumes;
  const doc = Array.isArray(list) && list.find(item => item?.id === id);
  if (!doc) return jsonError("Saved document not found.", 404);

  let browser;
  try {
    browser = await chromium.launch({ channel: "chrome", headless: false });
    const page = await browser.newPage({ serviceWorkers: "block" });

    if (type === "cover-letter") {
      await page.emulateMedia({ media: "print" });
      await page.setContent(buildCoverLetterHtml(doc, profile), { waitUntil: "load" });
      const pdf = await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true, tagged: true });
      return new Response(pdf, { headers: {
        "Content-Type": "application/pdf", "Cache-Control": "private, no-store",
        "Content-Disposition": 'attachment; filename="CareerSphere_Cover_Letter.pdf"',
      } });
    }

    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      const allowed = url.origin === origin && (url.pathname === "/document-print" || url.pathname.startsWith("/_next/static/"));
      return allowed && route.request().method() === "GET" ? route.continue() : route.abort();
    });
    await page.emulateMedia({ media: "print" });
    await page.goto(origin + "/document-print", { waitUntil: "domcontentloaded" });
    await page.waitForSelector("html[data-print-ready]", { state: "attached" });
    await page.evaluate(detail => window.dispatchEvent(new CustomEvent("render-document", { detail })), {
      snapshot: doc.snapshot, selectedTemplate: doc.selectedTemplate || "enhancv-classic-slate",
      customization: doc.customization || {}, legacyProfile: doc.snapshot ? undefined : profile,
    });
    await page.waitForSelector(".resume-print-sheet .resume-sheet");
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map(image => image.decode().catch(() => null)));
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    const pdf = await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true, tagged: true });
    return new Response(pdf, { headers: {
      "Content-Type": "application/pdf", "Cache-Control": "private, no-store",
      "Content-Disposition": 'attachment; filename="CareerSphere.pdf"',
    } });
  } catch (error) {
    console.error("Document export failed", error.name, error.message?.split("\n")[0]?.slice(0, 140));
    return jsonError("PDF could not be generated. Retry or use Print.", 503);
  } finally {
    await browser?.close();
  }
}
