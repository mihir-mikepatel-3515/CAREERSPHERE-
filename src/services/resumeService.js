"use client";

import { publicResumeCopy } from "@/lib/resumeHistory.mjs";
import { getCurrentMember } from "@/lib/memberAuth";

const LEGACY_BUILDER_PREFIX = "careersphere-resume-builder-";
const LEGACY_DRAFT_PREFIX = "careersphere-resume-draft-";
const COLLECTION_PREFIX = "careersphere-resumes-";
const PUBLIC_RESUMES_KEY = "careersphere-public-resumes";

function getMemberId() {
  try {
    const member = getCurrentMember();
    return member?.id ? String(member.id) : "default";
  } catch {
    return "default";
  }
}

function getCollectionKey() {
  return `${COLLECTION_PREFIX}${getMemberId()}`;
}

export const RESUME_FORMATS = [
  { id: "reverse-chronological", label: "Reverse Chronological", description: "Standard career progression (most recent first)" },
  { id: "functional", label: "Functional / Skills-First", description: "Emphasizes skills and capabilities up front" },
  { id: "combination", label: "Combination / Hybrid", description: "Balances skills summary with chronological history" },
  { id: "targeted", label: "Job-Targeted", description: "Tailored headline, summary, and selected records" },
  { id: "academic", label: "Academic CV", description: "Highlights education, research, and publications" },
  { id: "international", label: "International Standard", description: "Adaptable for global applications" },
];

export const COUNTRY_FORMATS = [
  { id: "india", label: "India", defaultPaper: "a4", note: "A4 format · Detailed education & technical skills" },
  { id: "usa", label: "USA", defaultPaper: "letter", note: "US Letter · Concise impact bullets, 1-2 pages" },
  { id: "canada", label: "Canada", defaultPaper: "letter", note: "US Letter · Achievement-focused, no photo" },
  { id: "uk", label: "United Kingdom", defaultPaper: "a4", note: "A4 CV · Clear personal profile & employment dates" },
  { id: "europe", label: "Europe", defaultPaper: "a4", note: "A4 Europass-aligned · Languages & structured dates" },
  { id: "australia", label: "Australia", defaultPaper: "a4", note: "A4 · Key responsibilities & measurable outcomes" },
];

export function createResumeId() {
  return `RES-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

function getDefaultCollection() {
  return {
    activeResumeId: null,
    resumes: [],
  };
}

export function getResumeCollection() {
  if (typeof window === "undefined") return getDefaultCollection();

  const memberId = getMemberId();
  const collectionKey = getCollectionKey();

  try {
    const raw = localStorage.getItem(collectionKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.resumes)) {
        return parsed;
      }
    }

    // One-time non-destructive migration from existing single-draft keys
    const legacyBuilder = localStorage.getItem(`${LEGACY_BUILDER_PREFIX}${memberId}`);
    const legacyDraft = localStorage.getItem(`${LEGACY_DRAFT_PREFIX}${memberId}`);
    const sourceRaw = legacyBuilder || legacyDraft;

    if (sourceRaw) {
      const draft = JSON.parse(sourceRaw);
      const id = createResumeId();
      const migrated = {
        activeResumeId: id,
        resumes: [
          {
            id,
            title: draft.resumeTitle || draft.customizations?.resumeTitle || "My Professional Resume",
            selectedTemplate: draft.selectedTemplate || "enhancv-double-contour",
            resumeFormat: "reverse-chronological",
            countryFormat: "india",
            customization: draft.customization || draft.customizations || {},
            syncedProfileAt: draft.syncedProfileAt || null,
            updatedAt: draft.updatedAt || new Date().toISOString(),
            createdAt: draft.updatedAt || new Date().toISOString(),
            status: draft.status || "DRAFT",
          },
        ],
      };

      localStorage.setItem(collectionKey, JSON.stringify(migrated));
      return migrated;
    }
  } catch (error) {
    console.error("Unable to read resume collection:", error);
  }

  return getDefaultCollection();
}

export function saveResumeCollection(collection) {
  if (typeof window === "undefined") return false;
  try {
    localStorage.setItem(getCollectionKey(), JSON.stringify(collection));
    return true;
  } catch (error) {
    console.error("Unable to save resume collection:", error);
    return false;
  }
}

export function listResumes() {
  return getResumeCollection().resumes || [];
}

export function createResumeVersion(initial = {}) {
  const collection = getResumeCollection();
  const now = new Date().toISOString();
  const newResume = {
    id: createResumeId(),
    title: initial.title || "Untitled Resume",
    selectedTemplate: initial.selectedTemplate || "enhancv-double-contour",
    resumeFormat: initial.resumeFormat || "reverse-chronological",
    countryFormat: initial.countryFormat || "india",
    jobTarget: initial.jobTarget || null,
    exampleSlug: initial.exampleSlug || null,
    customization: initial.customization || {},
    syncedProfileAt: initial.syncedProfileAt || null,
    createdAt: now,
    updatedAt: now,
    status: "DRAFT",
  };

  const next = {
    activeResumeId: newResume.resumeFormat === "academic-cv" ? collection.activeResumeId : newResume.id,
    resumes: [newResume, ...(collection.resumes || [])],
  };

  saveResumeCollection(next);
  return { resume: newResume, collection: next };
}

export function duplicateResumeVersion(resumeId) {
  const collection = getResumeCollection();
  const source = (collection.resumes || []).find((item) => item.id === resumeId);
  if (!source) return null;

  const now = new Date().toISOString();
  const copy = {
    ...source,
    history: [],
    id: createResumeId(),
    title: `${source.title || "Resume"} (Copy)`,
    createdAt: now,
    updatedAt: now,
    publicSlug: undefined,
  };

  const next = {
    activeResumeId: copy.id,
    resumes: [copy, ...(collection.resumes || [])],
  };

  saveResumeCollection(next);
  return { resume: copy, collection: next };
}

export function updateResumeVersion(resumeId, patch) {
  const collection = getResumeCollection();
  const now = new Date().toISOString();
  const resumes = (collection.resumes || []).map((item) =>
    item.id === resumeId
      ? {
          ...item,
          ...patch,
          updatedAt: now,
        }
      : item
  );

  const next = {
    ...collection,
    activeResumeId: resumeId,
    resumes,
  };

  saveResumeCollection(next);
  return next;
}

export function deleteResumeVersion(resumeId) {
  const collection = getResumeCollection();
  const remaining = (collection.resumes || []).filter((item) => item.id !== resumeId);
  const nextActive =
    collection.activeResumeId === resumeId
      ? remaining[0]?.id || null
      : collection.activeResumeId;

  const next = {
    activeResumeId: nextActive,
    resumes: remaining,
  };

  saveResumeCollection(next);
  return next;
}

export function publishPublicResume({ resume, profile }) {
  if (typeof window === "undefined" || !resume) {
    return { success: false, message: "Browser storage unavailable." };
  }

  try {
    const base = String(profile?.personalInfo?.fullName || resume.title || "resume")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "resume";

    const slug = `${base}-${String(resume.id).slice(-4).toLowerCase()}`;
    const existing = JSON.parse(localStorage.getItem(PUBLIC_RESUMES_KEY) || "{}");
    const registry =
      existing && typeof existing === "object" && !Array.isArray(existing) ? existing : {};

    registry[slug] = {
      slug,
      resume: publicResumeCopy(resume),
      profile,
      publishedAt: new Date().toISOString(),
    };

    localStorage.setItem(PUBLIC_RESUMES_KEY, JSON.stringify(registry));
    updateResumeVersion(resume.id, { publicSlug: slug, status: "PUBLISHED" });
    return { success: true, slug };
  } catch {
    return { success: false, message: "Unable to publish resume preview." };
  }
}

export function getPublicResumeBySlug(slug) {
  if (typeof window === "undefined" || !slug) return null;
  try {
    const raw = JSON.parse(localStorage.getItem(PUBLIC_RESUMES_KEY) || "{}");
    if (!raw || typeof raw !== "object") return null;
    return raw[String(slug)] || null;
  } catch {
    return null;
  }
}

// Legacy compatibility exports
export function getResumeDraft() {
  const collection = getResumeCollection();
  return (
    collection.resumes.find((r) => r.id === collection.activeResumeId) ||
    collection.resumes[0] ||
    null
  );
}

export function saveResumeDraft(draft) {
  const existing = getResumeDraft();
  if (!existing) {
    const res = createResumeVersion(draft);
    return { success: true, draft: res.resume };
  }
  updateResumeVersion(existing.id, draft);
  return { success: true, draft: getResumeDraft() };
}

export function deleteResumeDraft() {
  const existing = getResumeDraft();
  if (!existing) return false;
  deleteResumeVersion(existing.id);
  return true;
}
