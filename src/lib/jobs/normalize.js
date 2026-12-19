import { z } from "zod";
import { buildDedupeKey } from "./sync-core.mjs";

export const normalizedJobInputSchema = z.object({
  title: z.string().trim().min(1).max(200),
  company: z.string().trim().max(200).default("Company not listed"),
  companyLogo: z.string().trim().max(1000).default(""),
  location: z.string().trim().max(300).default("Location not specified"),
  country: z.string().trim().max(100).default(""),
  remote: z.boolean().default(false),
  jobType: z.enum(["full-time", "part-time", "contract", "freelance", "internship"]).default("full-time"),
  category: z.string().trim().max(100).default("Other"),
  skills: z.array(z.string().trim().min(1).max(80)).max(40).default([]),
  description: z.string().max(12000).default(""),
  salaryMin: z.number().nonnegative().nullable().default(null),
  salaryMax: z.number().nonnegative().nullable().default(null),
  currency: z.string().trim().max(8).default(""),
  postedAt: z.coerce.date().default(() => new Date()),
  expiresAt: z.coerce.date().nullable().default(null),
  source: z.string().trim().min(1).max(60),
  sourceName: z.string().trim().min(1).max(100),
  sourceUrl: z.string().url().max(2000).refine(value => {
    if (!URL.canParse(value)) return false;
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password;
  }),
  externalId: z.string().trim().min(1).max(200),
});

export function stripMarkup(value) {
  return String(value || "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeJob(input) {
  const parsed = normalizedJobInputSchema.safeParse({
    ...input,
    title: stripMarkup(input?.title),
    company: stripMarkup(input?.company || "Company not listed"),
    location: stripMarkup(input?.location || "Location not specified"),
    category: stripMarkup(input?.category || "Other"),
    description: stripMarkup(input?.description || "").slice(0, 5000),
    skills: (Array.isArray(input?.skills) ? input.skills : [])
      .map(stripMarkup).filter(Boolean).slice(0, 40),
  });
  if (!parsed.success) return null;

  const job = parsed.data;
  const dedupeKey = buildDedupeKey(job.title, job.company, job.location);
  return {
    ...job,
    dedupeKey,
    status: "active",
  };
}

export function normalizeJobType(value) {
  const type = String(value || "").toLowerCase();
  if (/intern/.test(type)) return "internship";
  if (/freelanc/.test(type)) return "freelance";
  if (/part.?time/.test(type)) return "part-time";
  if (/contract|temporary|temp/.test(type)) return "contract";
  return "full-time";
}
