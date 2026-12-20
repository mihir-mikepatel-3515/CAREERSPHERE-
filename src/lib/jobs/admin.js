import { getSafeHttpUrl } from "./external-links.mjs";
import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";

export const jobInput = z.object({
  title: z.string().trim().min(2).max(180),
  company: z.string().trim().min(2).max(180),
  location: z.string().trim().min(2).max(220),
  country: z.string().trim().max(100).optional().default(""),
  category: z.string().trim().min(1).max(100),
  workMode: z.enum(["On-site", "Hybrid", "Remote"]).default("On-site"),
  employmentType: z.enum(["full-time", "part-time", "contract", "freelance", "internship"]),
  salaryMin: z.coerce.number().nonnegative().nullable().optional(),
  salaryMax: z.coerce.number().nonnegative().nullable().optional(),
  currency: z.string().trim().max(8).optional().default("INR"),
  skills: z.array(z.string().trim().min(1).max(80)).max(40).default([]),
  description: z.string().trim().max(600).optional().default(""),
  sourceUrl: z.union([z.string().url().max(2000).refine(value => Boolean(getSafeHttpUrl(value)), "Use an HTTP or HTTPS application link."), z.literal("")]).optional().default(""),
});

function normalize(value) {
  return String(value || "").normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function toJobRow(input, externalId = randomUUID()) {
  const location = input.location.trim();
  const parts = location.split(",").map((part) => part.trim()).filter(Boolean);
  const country = input.country || parts.at(-1) || null;
  const title = input.title.trim();
  const company = input.company.trim();
  return {
    source: "careersphere",
    source_name: "CareerSphere",
    external_id: externalId,
    title,
    company,
    city: parts[0] || null,
    state: parts.length > 2 ? parts[1] : null,
    country,
    location_text: location,
    remote: input.workMode === "Remote",
    job_type: input.employmentType,
    category: input.category,
    skills: input.skills,
    snippet: input.description,
    salary_min: input.salaryMin || null,
    salary_max: input.salaryMax || null,
    currency: input.currency || null,
    source_url: input.sourceUrl || null,
    dedupe_key: [normalize(title), normalize(company), normalize(location)].join("|"),
    status: "active",
    updated_at: new Date().toISOString(),
  };
}

export function mapAdminJob(row) {
  return {
    id: row.id,
    title: row.title,
    company: row.company,
    category: row.category || "Other",
    location: row.location_text || [row.city, row.state, row.country].filter(Boolean).join(", "),
    country: row.country || "",
    salary: row.salary_min || row.salary_max ? `${row.currency || ""} ${row.salary_min ?? ""}${row.salary_max ? ` – ${row.salary_max}` : ""}`.trim() : "Not specified",
    salaryMin: row.salary_min,
    salaryMax: row.salary_max,
    currency: row.currency || "",
    skills: row.skills || [],
    description: row.snippet || "",
    workMode: row.remote ? "Remote" : "On-site",
    employmentType: row.job_type,
    source: row.source,
    sourceName: row.source_name,
    sourceUrl: row.source_url || "",
    status: row.status,
    featured: Boolean(row.featured),
    postedAt: row.posted_at,
  };
}
