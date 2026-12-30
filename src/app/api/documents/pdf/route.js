import { chromium } from "playwright-core";
import { createClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {extractOwnedPhotoPath,detectImageMime,fetchAccountImage} from "@/lib/server/profileImage";
import {googleAvatar} from "@/lib/accountAvatar.mjs";
import {getResumeTemplateMeta} from "@/data/resumeTemplates";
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

async function resolveServerPhotoData(photoRef, userId) {
  if (!photoRef || typeof photoRef !== "string") return "";
  if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(photoRef)) {
    return photoRef;
  }
  const objectPath = extractOwnedPhotoPath(photoRef, userId);
  if (!objectPath) return "";
  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.storage.from("profile-photos").download(objectPath);
    if (error || !data) return "";
    const buf = Buffer.from(await data.arrayBuffer());
    const mime = buf[0] === 0x89 && buf[1] === 0x50 ? "image/png"
      : buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP"
        ? "image/webp"
        : "image/jpeg";
    return `data:${mime};base64,${buf.toString("base64")}`;
  } catch {
    return "";
  }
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
  const { id, type = "resume",photoData="",skipPhoto=false } = await request.json().catch(() => ({})) || {};
  if (!id || typeof id !== "string") return jsonError("Choose a saved document.", 400);
  if (!["resume", "cover-letter", "portfolio"].includes(type)) return jsonError("Unsupported document type.", 400);

  if(photoData && (typeof photoData!=="string"||photoData.length>6990530||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(photoData)))return jsonError("Invalid photo.",400);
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
    return jsonError("Please complete at least 20% of your profile to continue.", 403);
  }

  const rawData = data.find(row => row.data_key === docsKey)?.data;
  const list = type === "portfolio"
    ? (Array.isArray(rawData?.portfolios) ? rawData.portfolios : Array.isArray(rawData) ? rawData : [])
    : type === "cover-letter"
      ? (Array.isArray(rawData?.coverLetters) ? rawData.coverLetters : Array.isArray(rawData) ? rawData : [])
      : rawData?.resumes;
  const doc = Array.isArray(list) && list.find(item => item?.id === id);
  if (!doc) return jsonError("Saved document not found.", 404);

  // Print is an isolated browser. Resolve the image before it renders, with no storage credentials in the print page.
  const wantsPhoto = !skipPhoto && (type==="portfolio" ? doc.customizations?.showPhoto :
    type==="resume" && doc.customization?.showPhoto!==false && getResumeTemplateMeta(doc.selectedTemplate).supportsPhoto);
  const info=profile?.personalInfo || {};
  const google=googleAvatar(user);
  const account=info.profilePhoto || info.profilePhotoUrl || info.photoUrl || google;
  const ref=type==="portfolio" ? (doc.customizations?.portfolioPhoto || info.profilePhoto)
    : doc.customization?.photoSource==="custom" ? doc.snapshot?.personalInfo?.profilePhoto : account;
  let resolvedPhotoData=wantsPhoto ? photoData : "";
  if (wantsPhoto && ref && !resolvedPhotoData) {
    resolvedPhotoData=await resolveServerPhotoData(ref,user.id);
    if (!resolvedPhotoData && google && (ref===google || ref.startsWith("idb:") && doc.customization?.photoSource!=="custom")) {
      const bytes=await fetchAccountImage(google);
      if (bytes) resolvedPhotoData="data:"+detectImageMime(bytes)+";base64,"+bytes.toString("base64");
    }
    if (!resolvedPhotoData) return jsonError("Photo unavailable. Change the photo on your dashboard or in the resume.",422);
  }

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
        ...doc, customizations: {...doc.customizations, portfolioPhoto:doc.customizations?.showPhoto ? resolvedPhotoData : ""}
      } : undefined,
      letter: type === "cover-letter" ? doc : undefined,
      snapshot: doc.snapshot, selectedTemplate: doc.selectedTemplate || "enhancv-classic-slate",
      customization: {...doc.customization,showPhoto:Boolean(wantsPhoto),photoData:type==="resume"?resolvedPhotoData:""}, legacyProfile: type === "portfolio" || !doc.snapshot ? profile : undefined,
    });
    await page.waitForSelector(".resume-print-sheet .resume-sheet",{state:"attached"});
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map(image => image.decode().catch(() => null)));
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    if (type==="resume" && resolvedPhotoData && doc.customization?.studio &&
        !await page.locator(".resume-sheet img").evaluateAll(images=>images.some(img=>img.naturalWidth>0 && img.src.startsWith("data:image/")))) {
      return jsonError("Photo could not be rendered. Choose another photo and retry.",422);
    }
    if(await page.locator(".folio[data-overflow=true]").count())return jsonError("Adjust margins or shorten the header before exporting.",422);
    await page.emulateMedia({media:"print"});
    const pdf = await page.pdf({ format: doc.customization?.paperSize==="letter"?"Letter":"A4", printBackground: true, preferCSSPageSize: true, tagged: true });
    const filename = safePdfFilename(doc, profile, type);
    return new Response(pdf, { headers: {
      "Content-Type": "application/pdf", "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": `attachment; filename="${filename}"`,
    } });
  } catch (error) {
    console.error("Document export failed", error.name, error.message?.split("\n")[0]?.slice(0, 140));
    return jsonError("PDF could not be generated. Retry or use Print.", 503);
  } finally {
    await browser?.close();
  }
}
