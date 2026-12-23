"use client";

import { getCurrentMember } from "@/lib/memberAuth";

const COLLECTION_PREFIX = "careersphere-cover-letters-";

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

export function createCoverLetterId() {
  return `CL-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

export function listCoverLetters() {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(getCollectionKey()) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function saveCoverLetters(letters) {
  if (typeof window === "undefined") return false;
  try {
    localStorage.setItem(getCollectionKey(), JSON.stringify(letters));
    return true;
  } catch {
    return false;
  }
}

export function createCoverLetter(initial = {}) {
  const letters = listCoverLetters();
  const now = new Date().toISOString();
  const letter = {
    id: createCoverLetterId(),
    title: initial.title || "Untitled Cover Letter",
    template: initial.template || "classic",
    linkedResumeId: initial.linkedResumeId || null,
    linkedJobId: initial.linkedJobId || null,
    exampleId: initial.exampleId || null,
    accentColor: initial.accentColor || "#2563eb",
    recipientName: initial.recipientName || "Hiring Manager",
    companyName: initial.companyName || "",
    jobTitle: initial.jobTitle || "",
    jobDescription: initial.jobDescription || "",
    salutation: initial.salutation || "Dear Hiring Manager,",
    opening: initial.opening || "",
    body: initial.body || "",
    closing: initial.closing || "",
    signOff: initial.signOff || "Sincerely,",
    createdAt: now,
    updatedAt: now,
  };

  const next = [letter, ...letters];
  saveCoverLetters(next);
  return { letter, letters: next };
}

export function updateCoverLetter(letterId, patch) {
  const letters = listCoverLetters();
  const now = new Date().toISOString();
  const next = letters.map((item) =>
    item.id === letterId ? { ...item, ...patch, updatedAt: now } : item
  );
  saveCoverLetters(next);
  return next;
}

export function duplicateCoverLetter(letterId) {
  const letters = listCoverLetters();
  const source = letters.find((item) => item.id === letterId);
  if (!source) return null;

  const now = new Date().toISOString();
  const copy = {
    ...source,
    id: createCoverLetterId(),
    title: `${source.title || "Cover Letter"} (Copy)`,
    createdAt: now,
    updatedAt: now,
  };

  const next = [copy, ...letters];
  saveCoverLetters(next);
  return { letter: copy, letters: next };
}

export function deleteCoverLetter(letterId) {
  const next = listCoverLetters().filter((item) => item.id !== letterId);
  saveCoverLetters(next);
  return next;
}
