import { Buffer } from "node:buffer";
import { z } from "zod";

export const jobSearchQuerySchema = z.object({
  title: z.string().trim().max(160).optional(),
  employer: z.string().trim().max(100).optional(),
  city: z.string().trim().max(100).optional(),
  experienceMin: z.coerce.number().int().min(0).max(720).optional(),
  experienceMax: z.coerce.number().int().min(0).max(720).optional(),
  currency: z.string().regex(/^[A-Z]{3}$/).optional(),
  minimumScore: z.coerce.number().min(80).max(100).optional(),
  verificationStatus: z.enum(["employer", "government", "cross-verified", "admin-reviewed"]).optional(),
  q: z.string().trim().max(160).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  cursor: z.string().max(3000).optional(),
  region: z.enum(["near-me", "gujarat", "india", "worldwide", "remote"]).optional(),
  location: z.string().trim().max(100).optional(),
  district: z.string().trim().max(100).optional(),
  postalCode: z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9 -]{0,11}$/).optional(),
  state: z.string().trim().max(100).optional(),
  country: z.string().trim().max(100).optional(),
  postalRadius: z.coerce.number().refine(value => [10,25,50,100].includes(value)).optional(),
  radiusKm: z.coerce.number().int().min(1).max(500).optional(),
  userLat: z.coerce.number().min(-90).max(90).optional(),
  userLon: z.coerce.number().min(-180).max(180).optional(),
  userCity: z.string().trim().max(100).optional(),
  userDistrict: z.string().trim().max(100).optional(),
  userState: z.string().trim().max(100).optional(),
  userCountry: z.string().trim().max(100).optional(),
  remote: z.enum(["true", "false"]).optional(),
  workMode: z.enum(["remote", "hybrid", "on-site"]).optional(),
  jobType: z.enum(["full-time", "part-time", "contract", "freelance", "internship"]).optional(),
  experienceLevel: z.enum(["fresher", "diploma-iti", "junior", "mid", "senior"]).optional(),
  sector: z.enum(["government", "private"]).optional(),
  category: z.string().trim().max(100).optional(),
  education: z.string().trim().max(100).optional(),
  deadlineDays: z.coerce.number().int().min(1).max(365).optional(),
  source: z.string().trim().max(60).optional(),
  days: z.coerce.number().int().min(1).max(365).optional(),
  skills: z.string().trim().max(200).optional(),
  salaryMin: z.coerce.number().nonnegative().optional(),
  salaryMax: z.coerce.number().nonnegative().optional(),
  sort: z.enum(["best-match", "newest", "relevance", "salary", "salary-desc", "salary-asc", "nearest", "deadline", "recommended", "verified"]).default("relevance"),
});

const cursorSchema = z.object({
  postedAt: z.string().datetime({ offset: true }),
  id: z.string().uuid(),
  salary: z.string().optional(),
  relevance: z.string().optional(),
});

export function decodeCursor(value) {
  if (!value) return null;
  try {
    const parsed = cursorSchema.safeParse(JSON.parse(Buffer.from(value, "base64url").toString("utf8")));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

export function encodeCursor(value) {
  return value ? Buffer.from(JSON.stringify(value)).toString("base64url") : null;
}

export function buildSearchRpcArgs(filters, cursor, limit = 20) {
  return {
    p_q: filters.q || null,
    p_location: filters.location || null,
    p_remote: filters.remote === undefined ? null : filters.remote === "true",
    p_job_type: filters.jobType || null,
    p_category: filters.category || null,
    p_source: filters.source || null,
    p_days: filters.days || null,
    p_skills: (filters.skills || "").split(",").map((skill) => skill.trim().toLowerCase()).filter(Boolean),
    p_salary_min: filters.salaryMin ?? null,
    p_salary_max: filters.salaryMax ?? null,
    p_sort: filters.sort,
    p_cursor: cursor,
    p_limit: limit,
  };
}
