"use client";

import { jobsData } from "@/data/jobsData";

const ADMIN_JOBS_KEY = "careersphere-admin-jobs";
const ADMIN_CATEGORIES_KEY = "careersphere-admin-categories";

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

function readAdminJobOverlay() {
  if (typeof window === "undefined") {
    return { added: [], updated: {}, deletedIds: [] };
  }

  try {
    const raw = JSON.parse(localStorage.getItem(ADMIN_JOBS_KEY) || "null");
    if (!raw || typeof raw !== "object") {
      return { added: [], updated: {}, deletedIds: [] };
    }

    return {
      added: Array.isArray(raw.added) ? raw.added : [],
      updated: raw.updated && typeof raw.updated === "object" ? raw.updated : {},
      deletedIds: Array.isArray(raw.deletedIds) ? raw.deletedIds : [],
    };
  } catch {
    return { added: [], updated: {}, deletedIds: [] };
  }
}

function writeAdminJobOverlay(overlay) {
  if (typeof window === "undefined") return false;
  try {
    localStorage.setItem(ADMIN_JOBS_KEY, JSON.stringify(overlay));
    return true;
  } catch {
    return false;
  }
}

export function getAllJobs() {
  const { added, updated, deletedIds } = readAdminJobOverlay();
  const deletedSet = new Set(deletedIds.map(String));

  const baseJobs = jobsData
    .filter((job) => !deletedSet.has(String(job.id)))
    .map((job) => (updated[job.id] ? { ...job, ...updated[job.id] } : job));

  const customJobs = added
    .filter((job) => !deletedSet.has(String(job.id)))
    .map((job) => (updated[job.id] ? { ...job, ...updated[job.id] } : job));

  return [...customJobs, ...baseJobs];
}

export function getManagedJobById(jobId) {
  return getAllJobs().find((job) => String(job.id) === String(jobId)) || null;
}

export function createAdminJob(input) {
  const overlay = readAdminJobOverlay();
  const newJob = {
    ...input,
    id: `ADM-${Date.now()}`,
    posted: "Just now",
    isDemo: true,
    skills: Array.isArray(input.skills) ? input.skills : [],
    responsibilities: Array.isArray(input.responsibilities) ? input.responsibilities : [],
    requirements: Array.isArray(input.requirements) ? input.requirements : [],
  };
  overlay.added = [newJob, ...overlay.added];
  const success = writeAdminJobOverlay(overlay);
  return { success, job: success ? newJob : null };
}

export function updateAdminJob(jobId, changes) {
  const overlay = readAdminJobOverlay();
  const addedIndex = overlay.added.findIndex((item) => String(item.id) === String(jobId));

  if (addedIndex >= 0) {
    overlay.added[addedIndex] = { ...overlay.added[addedIndex], ...changes };
  } else {
    overlay.updated[jobId] = { ...(overlay.updated[jobId] || {}), ...changes };
  }

  const success = writeAdminJobOverlay(overlay);
  return { success, job: success ? getManagedJobById(jobId) : null };
}

export function deleteAdminJob(jobId) {
  const overlay = readAdminJobOverlay();
  overlay.added = overlay.added.filter((item) => String(item.id) !== String(jobId));
  if (!overlay.deletedIds.includes(String(jobId))) {
    overlay.deletedIds = [...overlay.deletedIds, String(jobId)];
  }
  return writeAdminJobOverlay(overlay);
}

export function getManagedCategories() {
  if (typeof window === "undefined") return DEFAULT_JOB_CATEGORIES;

  try {
    const saved = JSON.parse(localStorage.getItem(ADMIN_CATEGORIES_KEY) || "null");
    if (Array.isArray(saved) && saved.length > 0) return saved;
  } catch {
    // ignore
  }

  return DEFAULT_JOB_CATEGORIES;
}

export function saveManagedCategories(categories) {
  if (typeof window === "undefined") return false;
  try {
    localStorage.setItem(ADMIN_CATEGORIES_KEY, JSON.stringify(categories));
    return true;
  } catch {
    return false;
  }
}
