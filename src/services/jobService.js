"use client";

export const DEFAULT_JOB_CATEGORIES = [
  "IT & Software",
  "Engineering",
  "Pharmaceutical",
  "Manufacturing",
  "Banking & Finance",
  "Customer Service",
  "Sales & Marketing",
  "Healthcare",
  "Education",
  "Hospitality",
  "Logistics & Transportation",
  "Other",
];

export async function getAllJobs() {
  const response = await fetch("/api/job-board?sort=newest", { cache: "no-store" });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.message || "Supabase job listings are unavailable.");
  }
  return Array.isArray(payload.jobs) ? payload.jobs : [];
}

export async function getManagedJobById(jobId) {
  const id = String(jobId || "");
  if (!id) return null;
  const response = await fetch(`/api/jobs/${encodeURIComponent(id)}`, { cache: "no-store" });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) return null;
  return payload.job || null;
}

export function getManagedCategories() {
  return DEFAULT_JOB_CATEGORIES;
}
