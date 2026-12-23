import { chromium } from "playwright-core";
import { createClient } from "@/lib/supabase/server";
import { profileProgress } from "@/lib/profileProgress.mjs";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { jsonError } from "@/lib/server/authStore";

const origin = "http://localhost:3001";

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
  const { id } = await request.json().catch(() => ({})) || {};
  if (!id || typeof id !== "string") return jsonError("Choose a saved document.", 400);
  const profileKey = "careersphere-profile-" + user.id;
  const docsKey = "careersphere-resumes-" + user.id;
  const { data, error } = await db.from("user_data").select("data_key,data")
    .eq("user_id", user.id).in("data_key", [profileKey, docsKey]);
  if (error) return jsonError("Unable to load the saved document.", 503);
  const profile = data.find(row => row.data_key === profileKey)?.data;
  if (!profileProgress(profile).resumeUnlocked) return jsonError("Please complete at least 50% of your profile to continue.", 403);
  const documents = data.find(row => row.data_key === docsKey)?.data?.resumes;
  const doc = Array.isArray(documents) && documents.find(item => item?.id === id);
  if (!doc) return jsonError("Saved document not found.", 404);

  let browser;
  try {
    browser = await chromium.launch({ channel: "chrome", headless: false });
    const page = await browser.newPage({ serviceWorkers: "block" });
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
