import { sponsorshipEvidence } from "./advanced-search.mjs";
import { documentedRequirements, groupRequirementFindings } from "./requirement-evidence.mjs";
import { vacancyLanguage } from "./job-language.mjs";
import { factualTokens } from "./translation-evidence.mjs";
import { normalized } from "./intelligence.mjs";

const ATS = {
  greenhouse: ["boards.greenhouse.io","job-boards.greenhouse.io","boards.eu.greenhouse.io"],
  lever: ["jobs.lever.co","jobs.eu.lever.co"],
  ashby: ["jobs.ashbyhq.com"],
};

export function recruitmentUrl(value) {
  if (!URL.canParse(value)) return null;
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.port ||
      !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(url.hostname) || /^\d+\./.test(url.hostname) ||
      /\.(localhost|local|internal|test|invalid)$/.test(url.hostname) || url.pathname.split("/").filter(Boolean).length === 0) return null;
  return url;
}

export function canonicalRecruitmentUrl(value) {
  const url = recruitmentUrl(value);
  if (!url) return null;
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_.+|gh_src|source|ref)$/i.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  url.hash = "";
  url.pathname = url.pathname.replace(/\/+$/, "");
  return url.href;
}

const languageNames = "english|french|german|spanish|italian|portuguese|dutch|polish|swedish|hindi|gujarati";
const mandatoryLanguage = new RegExp(
  String.raw`\bmust (?:speak|be fluent in)\s+(${languageNames})\b(?!\s+(?:preferred|is preferred|is not required))|\b(${languageNames})\s+(?:fluency|proficiency)\s+(?:is\s+)?(?:required|mandatory)\b`,
  "g",
);
const explicitFluency = new RegExp(
  String.raw`\bmust be fluent in\s+(${languageNames})\b|\b(?:(${languageNames}) fluency|fluency in (${languageNames}))\s+(?:is\s+)?(?:required|mandatory)\b`, "g",
);
const mandatoryWorkAuthorization =
  /\bmust\s+(?:already\s+)?(?:be (?:legally )?authori[sz]ed to work|have (?:the )?right to work)\s+in\s+(?:the\s+)?(united states|us|usa|india|united kingdom|uk|canada|australia)\b/g;

export function extractRequirements(job) {
  const description = String(job.description || "");
  const lower = description.toLowerCase();
  const visaSponsorship = sponsorshipEvidence(description);
  const documented = groupRequirementFindings(documentedRequirements(description));
  // Only an explicitly mandatory range qualifies as a minimum. Keep the source text separately.
  const explicitDescription = lower.split(/(?<=[;.!?])\s+/).filter(clause =>
    !/\b(?:preferred|optional|desirable|nice to have|not required|either|or equivalent)\b/.test(clause)).join(" ");
  const experience = explicitDescription.match(/\b(?:minimum(?: of)?|at least|required:)\s*(\d{1,2})\s*(?:[–-]\s*(\d{1,2})\s*)?(?:\+\s*)?years?\b/) ||
    explicitDescription.match(/\b(\d{1,2})\s*[–-]\s*(\d{1,2})\s*years?\s+(?:of\s+)?(?:relevant\s+)?experience\s+(?:is\s+)?required\b/);
  const workplace = job.workplace || (/\bhybrid\b/i.test(job.location) ? "hybrid" : job.remote
    ? "remote" : /\b(?:on[- ]site|in[- ]office)\b/i.test(job.location) ? "on-site" : undefined);
  const geo = normalized(job.location);
  const restriction = geo.match(/(?:^|\b)(united states|us|usa|india|united kingdom|uk|europe|european union|eu)\s+only\b/);
  const languages = [...lower.matchAll(mandatoryLanguage)].map(match => match[1] || match[2]);
  const fluency = [...explicitDescription.matchAll(explicitFluency)]
    .map(match=>({language:match[1] || match[2] || match[3],level:"Fluent"}));
  const workAuthorization = [...lower.matchAll(mandatoryWorkAuthorization)].map(match => normalized(match[1]));
  const ca = /(?:\b(?:ca|chartered accountant)\s+(?:qualification\s+)?(?:is\s+)?(?:required|mandatory)\b|\b(?:mandatory|required)\s+(?:ca|chartered accountant)\b)/i.test(description);
  return {
    ...documented,
    ...(visaSponsorship ? {visaSponsorship} : {}),
    ...job.structuredRequirements,
    ...(languages.length ? {languages:[...new Set([...(job.structuredRequirements?.languages || []),...languages])]} : {}),
    ...(fluency.length && !job.structuredRequirements?.languageProficiencies ? {languageProficiencies:fluency} : {}),
    ...(workAuthorization.length ? {workAuthorization:[...new Set([...(job.structuredRequirements?.workAuthorization || []),...workAuthorization])]} : {}),
    ...(/\b(?:must|requires?|required|mandatory|eligibility|qualifications?|licen[cs]es?|prerequisites?)\b/.test(lower) &&
      !job.structuredRequirements ? {requiresReview:true} : {}),
    ...(experience && job.structuredRequirements?.minimumMonths==null && documented.minimumMonths==null ? { minimumMonths: Number(experience[1])*12,
      ...(experience[2] ? { maximumMonths: Number(experience[2])*12 } : {}) } : {}),
    ...(ca ? { certifications:[...new Set([...(job.structuredRequirements?.certifications||[]),"CA"])] } : {}),
    ...(workplace ? {workplace} : {}),
    ...(workplace === "remote" && restriction ? {remoteCountries:[normalized(restriction[1])]} : {}),
    ...(workplace === "remote" && /^(?:remote[ :·-]+)?(?:worldwide|global|anywhere in the world|anywhere)$/.test(geo) ? {remoteWorldwide:true} : {}),
  };
}

export function ingestionEvidence(job, now) {
  const application = recruitmentUrl(job.applyUrl || job.sourceUrl);
  const source = recruitmentUrl(job.sourceUrl);
  const board = job.externalId.split(":")[0];
  const path = source?.pathname.split("/").filter(Boolean) || [];
  const trustedEmployer = ATS[job.source]?.includes(source?.hostname) && path[0]?.toLowerCase() === board.toLowerCase() &&
    path.length >= 2 && application?.origin === source.origin &&
    application.pathname.replace(/\/(?:apply|application)\/?$|\/$/,"") === source.pathname.replace(/\/$/,"");
  const government = job.source === "jobtech" && source?.origin === "https://arbetsformedlingen.se" &&
    source.pathname === "/platsbanken/annonser/"+job.externalId && application?.href === source.href;
  const posted = job.originalPostedAt && new Date(job.originalPostedAt);
  const reliable = posted && Number.isFinite(posted.getTime()) && posted <= now;
  const language = vacancyLanguage(job.originalLanguage,job.title+" "+(job.description || ""));
  const requirements = extractRequirements(job);
  if (language && language !== "en" && !job.structuredRequirements) requirements.requiresReview = true;
  if (/^[A-Za-z0-9][A-Za-z0-9 -]{0,11}$/.test(job.postalCode || "")) requirements.postalCode = job.postalCode;
  return {
    verification_status: !application || !source ? "suspicious" : trustedEmployer ? "employer" : government ? "government" : "pending",
    original_posted_at: reliable ? posted.toISOString() : null,
    canonical_url: canonicalRecruitmentUrl(application?.href),
    apply_url: application?.href || null,
    employer_url: recruitmentUrl(job.employerUrl)?.href || null,
    last_synced_at: now.toISOString(),
    last_verified_at: trustedEmployer || government ? now.toISOString() : null,
    requirements,
    source_content: { title: job.title, description: job.description || "", language,
      ...(job.requisitionId ? {requisition:String(job.requisitionId).slice(0,100)} : {}) },
  };
}

export function translationPreservesEvidence(original, translated) {
  return original.description !== translated.description &&
    (!original.company || ![original.title,original.description].join(" ").includes(original.company) ||
      [translated.title,translated.description].join(" ").includes(original.company)) &&
    ["title","description"].every(field =>
      JSON.stringify(factualTokens(original[field])) === JSON.stringify(factualTokens(translated[field])));
}
