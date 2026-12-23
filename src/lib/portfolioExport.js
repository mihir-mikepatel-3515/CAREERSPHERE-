"use client";

import { getProfilePhoto } from "./profilePhotoStorage";

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    return ["http:", "https:", "mailto:"].includes(parsed.protocol) ? parsed.href : "";
  } catch {
    return "";
  }
}

export async function resolveEmbeddedPhoto(photoRef) {
  if (!photoRef || typeof photoRef !== "string") return "";
  try {
    let targetUrl = photoRef;
    let objectUrl = "";
    if (photoRef.startsWith("idb:")) {
      objectUrl = (await getProfilePhoto(photoRef)) || "";
      targetUrl = objectUrl;
    }
    if (!targetUrl) return "";
    const response = await fetch(targetUrl);
    if (!response.ok) return "";
    const blob = await response.blob();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === "string" ? reader.result : "");
      reader.onerror = () => resolve("");
      reader.readAsDataURL(blob);
    });
  } catch {
    return "";
  }
}

export async function downloadPortfolioHtml(portfolio, profile) {
  const info = profile?.personalInfo || {};
  const custom = portfolio?.customizations || {};
  const name = info.fullName || portfolio?.title || "Candidate";
  const headline = custom.tagline || profile?.professionalHeadline || info.headline || "";
  const summary = custom.about || profile?.professionalSummary || "";
  const location = [info.city, info.country].filter(Boolean).join(", ") || info.location || "";
  const showPhoto = custom.showPhoto !== false;
  const photoDataUrl = showPhoto ? await resolveEmbeddedPhoto(info.profilePhoto) : "";
  const initials = (name.match(/\p{L}/gu) || ["C"]).slice(0, 2).join("").toUpperCase();
  const visible = new Set(Array.isArray(custom.visibleSections) ? custom.visibleSections : ["about", "experience", "education", "skills", "projects", "contact"]);
  const isDark = custom.themeMode === "dark";
  const accent = /^#[0-9a-f]{3,8}$/i.test(custom.accentColor || "") ? custom.accentColor : "#2563eb";
  const radius = /^\d{1,2}px$/.test(custom.cardRadius)?custom.cardRadius:"14px";
  const fontStack = custom.fontStyle === "serif"
    ? 'Georgia, "Times New Roman", serif'
    : custom.fontStyle === "mono"
      ? '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace'
      : "system-ui, -apple-system, Segoe UI, Roboto, sans-serif";

  const projects = (Array.isArray(profile?.projects) ? profile.projects : []).filter((p) => !p?.isDeleted && p?.projectName);
  const experience = (Array.isArray(profile?.workExperience) ? profile.workExperience : []).filter((w) => !w?.isDeleted && w?.jobTitle);
  const education = (Array.isArray(profile?.education) ? profile.education : []).filter((e) => !e?.isDeleted && e?.degree);
  const skills = (Array.isArray(profile?.technicalSkills) ? profile.technicalSkills : [])
    .map((s) => (typeof s === "string" ? s : s?.skillName || s?.name || ""))
    .filter(Boolean);

  const links = [
    ["LinkedIn", safeUrl(profile?.socialLinks?.linkedin)],
    ["GitHub", safeUrl(profile?.socialLinks?.github)],
    ["Website", safeUrl(profile?.socialLinks?.website)],
  ].filter(([, href]) => Boolean(href));

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(name)} — Portfolio</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #0f172a; background: #f8fafc; line-height: 1.6; }
  .wrap { max-width: 960px; margin: 0 auto; padding: 40px 20px; display: grid; gap: 28px; }
  .hero { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 18px; padding: 28px; display: flex; flex-wrap: wrap; gap: 22px; align-items: center; }
  .avatar { width: 92px; height: 92px; border-radius: 50%; overflow: hidden; border: 2px solid #2563eb; background: #eff6ff; color: #2563eb; display: grid; place-items: center; font-size: 28px; font-weight: 700; flex-shrink: 0; }
  .avatar img { width: 100%; height: 100%; object-fit: cover; }
  h1 { margin: 0 0 4px; font-size: clamp(24px, 3vw, 34px); }
  .headline { margin: 0 0 8px; color: #2563eb; font-weight: 600; font-size: 16px; }
  .meta { color: #475569; font-size: 14px; display: flex; flex-wrap: wrap; gap: 12px; }
  .links { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; }
  .links a { text-decoration: none; color: #2563eb; border: 1px solid #cbd5e1; border-radius: 9999px; padding: 5px 12px; font-size: 13px; font-weight: 600; }
  section { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 24px; display: grid; gap: 14px; }
  h2 { margin: 0; font-size: 19px; color: #0f172a; border-bottom: 1px solid #f1f5f9; padding-bottom: 8px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; }
  .card { border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; background: #f8fafc; }
  .card h3 { margin: 0 0 4px; font-size: 16px; }
  .card small { color: #475569; display: block; margin-bottom: 6px; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .chip { background: #eff6ff; color: #1d4ed8; padding: 5px 12px; border-radius: 9999px; font-size: 13px; font-weight: 600; }
</style>
</head>
<body>
<div class="wrap">
  <header class="hero">
    <div class="avatar">${photoDataUrl ? `<img src="${photoDataUrl}" alt="${escapeHtml(name)}" />` : escapeHtml(initials)}</div>
    <div style="flex:1;min-width:240px;">
      <h1>${escapeHtml(name)}</h1>
      ${headline ? `<p class="headline">${escapeHtml(headline)}</p>` : ""}
      <div class="meta">
        ${visible.has("contact")&&location ? `<span>${escapeHtml(location)}</span>` : ""}
        ${visible.has("contact")&&info.email ? `<span>${escapeHtml(info.email)}</span>` : ""}
      </div>
      ${visible.has("contact")&&links.length ? `<div class="links">${links.map(([label, href]) => `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`).join("")}</div>` : ""}
    </div>
  </header>
  ${visible.has("about")&&summary ? `<section><h2>About</h2><p style="margin:0;">${escapeHtml(summary)}</p></section>` : ""}
  ${visible.has("skills")&&skills.length ? `<section><h2>Skills</h2><div class="chips">${skills.map((s) => `<span class="chip">${escapeHtml(s)}</span>`).join("")}</div></section>` : ""}
  ${visible.has("projects")&&projects.length ? `<section><h2>Projects</h2><div class="grid">${projects.map((p) => `<article class="card">${/^data:image\/(jpeg|png|webp);base64,/.test(custom.projectImages?.[p.id||p.projectName])?`<img width="100%" alt="" src="${escapeHtml(custom.projectImages[p.id||p.projectName])}">`:""}<h3>${escapeHtml(p.projectName)}</h3>${p.role ? `<small>${escapeHtml(p.role)}</small>` : ""}<p style="margin:0;font-size:14px;">${escapeHtml(p.description || "")}</p></article>`).join("")}</div></section>` : ""}
  ${visible.has("experience")&&experience.length ? `<section><h2>Experience</h2><div class="grid">${experience.map((w) => `<article class="card"><h3>${escapeHtml(w.jobTitle)}</h3><small>${escapeHtml(w.company || "")}${w.startDate ? ` · ${escapeHtml(w.startDate)} – ${w.isCurrent ? "Present" : escapeHtml(w.endDate || "")}` : ""}</small><p style="margin:0;font-size:14px;">${escapeHtml(w.responsibilities || "")}</p></article>`).join("")}</div></section>` : ""}
  ${visible.has("education")&&education.length ? `<section><h2>Education</h2><div class="grid">${education.map((e) => `<article class="card"><h3>${escapeHtml(e.degree)}</h3><small>${escapeHtml(e.institution || "")}${e.endDate ? ` · ${escapeHtml(e.endDate)}` : ""}</small></article>`).join("")}</div></section>` : ""}
</div>
${custom.extraBody?`<section><h2>${escapeHtml(custom.extraTitle)}</h2><p>${escapeHtml(custom.extraBody)}</p></section>`:""}
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  const safeName = name.trim().replace(/\s+/g, "_").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 60) || "CareerSphere";
  link.download = `${safeName}_Portfolio.html`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
