import { chromium } from "playwright-core";
import { createClient } from "@/lib/supabase/server";
import { profileProgress } from "@/lib/profileProgress.mjs";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { jsonError } from "@/lib/server/authStore";

const ALLOWED_ORIGINS = new Set(["http://localhost:3000", "http://localhost:3001"]);

function safePdfFilename(doc, profile, type) {
  const rawName =
    doc?.snapshot?.personalInfo?.fullName ||
    doc?.fullName ||
    profile?.personalInfo?.fullName ||
    doc?.title ||
    "CareerSphere";
  const prefix = String(rawName)
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^A-Za-z0-9_-]/g, "")
    .slice(0, 60) || "CareerSphere";
  if (type === "cover-letter") return `${prefix}_Cover_Letter.pdf`;
  if (type === "portfolio") return `${prefix}_Portfolio.pdf`;
  const isCv = doc?.kind === "cv" || doc?.resumeFormat === "academic-cv";
  return `${prefix}_${isCv ? "CV" : "Resume"}.pdf`;
}

export async function POST(request) {
  const reqOrigin = request.headers.get("origin") || "";
  const origin = ALLOWED_ORIGINS.has(reqOrigin)
    ? reqOrigin
    : process.env.NEXT_PUBLIC_APP_URL === "http://localhost:3000"
      ? "http://localhost:3000"
      : "http://localhost:3001";
  if (process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321" ||
      !ALLOWED_ORIGINS.has(origin) || process.env.VERCEL) {
    return jsonError("Local PDF rendering is unavailable. Use Print to save a PDF.", 503);
  }
  if (reqOrigin !== origin || !request.headers.get("content-type")?.startsWith("application/json")) {
    return jsonError("Invalid export request.", 403);
  }
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return jsonError("Please sign in.", 401);
  const limited = await enforceRateLimit(request, "document-pdf", { userId: user.id, limit: 12, windowSeconds: 60 });
  if (limited) return limited;
  const { id, type = "resume",photoData="" } = await request.json().catch(() => ({})) || {};
  if (!id || typeof id !== "string") return jsonError("Choose a saved document.", 400);

  if(photoData && (typeof photoData!=="string"||photoData.length>2850000||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(photoData)))return jsonError("Invalid photo.",400);
  const profileKey = "careersphere-profile-" + user.id;
  const docsKey = type === "portfolio"
    ? "careersphere-portfolios-" + user.id
    : type === "cover-letter"
      ? "careersphere-cover-letters-" + user.id
      : "careersphere-resumes-" + user.id;

  const { data, error } = await db.from("user_data").select("data_key,data")
    .eq("user_id", user.id).in("data_key", [profileKey, docsKey]);
  if (error) return jsonError("Unable to load the saved document.", 503);
  const profile = data.find(row => row.data_key === profileKey)?.data;
  if (type !== "portfolio" && !profileProgress(profile).resumeUnlocked) {
    return jsonError("Please complete at least 50% of your profile to continue.", 403);
  }

  const rawData = data.find(row => row.data_key === docsKey)?.data;
  const list = type === "portfolio"
    ? (Array.isArray(rawData?.portfolios) ? rawData.portfolios : Array.isArray(rawData) ? rawData : [])
    : type === "cover-letter"
      ? (Array.isArray(rawData?.coverLetters) ? rawData.coverLetters : Array.isArray(rawData) ? rawData : [])
      : rawData?.resumes;
  const doc = Array.isArray(list) && list.find(item => item?.id === id);
  if (!doc) return jsonError("Saved document not found.", 404);

  let browser;
  try {
    browser = await chromium.launch({ channel: "chrome", headless: true });
    const page = await browser.newPage({ serviceWorkers: "block" });

    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      const allowed = url.origin === origin && (url.pathname === "/document-print" || url.pathname.startsWith("/_next/static/"));
      return allowed && route.request().method() === "GET" ? route.continue() : route.abort();
    });
    await page.emulateMedia({ media: doc.customization?.studio&&type!=="cover-letter"?"screen":"print" });
    await page.goto(origin + "/document-print", { waitUntil: "domcontentloaded" });
    await page.waitForSelector("html[data-print-ready]", { state: "attached" });
    await page.evaluate(detail => window.dispatchEvent(new CustomEvent("render-document", { detail })), {
      portfolio: type === "portfolio" ? {
        ...doc, customizations: {...doc.customizations, portfolioPhoto:doc.customizations?.showPhoto ? photoData : ""}
      } : undefined,
      letter: type === "cover-letter" ? doc : undefined,
      snapshot: doc.snapshot, selectedTemplate: doc.selectedTemplate || "enhancv-classic-slate",
      customization: {...doc.customization,photoData:type==="resume"?photoData:""}, legacyProfile: type === "portfolio" || !doc.snapshot ? profile : undefined,
    });
    await page.waitForSelector(".resume-print-sheet .resume-sheet",{state:"attached"});
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map(image => image.decode().catch(() => null)));
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    if(await page.locator(".folio[data-overflow=true]").count())return jsonError("Adjust margins or shorten the header before exporting.",422);
    await page.emulateMedia({media:"print"});
    const pdf = await page.pdf({ format: doc.customization?.paperSize==="letter"?"Letter":"A4", printBackground: true, preferCSSPageSize: true, tagged: true });
    const filename = safePdfFilename(doc, profile, type);
    return new Response(pdf, { headers: {
      "Content-Type": "application/pdf", "Cache-Control": "private, no-store",
      "Content-Disposition": `attachment; filename="${filename}"`,
    } });
  } catch (error) {
    console.error("Document export failed", error.name, error.message?.split("\n")[0]?.slice(0, 140));
    return jsonError("PDF could not be generated. Retry or use Print.", 503);
  } finally {
    await browser?.close();
  }
}
