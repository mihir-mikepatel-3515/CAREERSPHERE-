"use client";

import { getCurrentMember } from "@/lib/memberAuth";

const LEGACY_DRAFT_PREFIX = "careersphere-portfolio-draft-";
const COLLECTION_PREFIX = "careersphere-portfolios-";
const PUBLIC_PORTFOLIOS_KEY = "careersphere-public-portfolios";

function getMemberId() {
  try {
    const member = getCurrentMember();
    return member?.id ? String(member.id) : null;
  } catch {
    return null;
  }
}

function getCollectionKey() {
  const id = getMemberId();
  return id ? `${COLLECTION_PREFIX}${id}` : null;
}

function getLegacyKey() {
  const id = getMemberId();
  return id ? `${LEGACY_DRAFT_PREFIX}${id}` : null;
}

function toSlug(value) {
  return String(value || "candidate")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "candidate";
}

function encodeUtf8Base64Url(textValue) {
  const bytes = new TextEncoder().encode(textValue);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeUtf8Base64Url(token) {
  const normalized = String(token || "").replace(/-/g, "+").replace(/_/g, "/");
  const padding = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + padding);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function sanitizeShareProfile(profile = {}) {
  const info = profile.personalInfo || {};
  const photo =
    typeof info.profilePhoto === "string" && info.profilePhoto.startsWith("http")
      ? info.profilePhoto
      : "";

  return {
    personalInfo: {
      fullName: info.fullName || "",
      email: info.email || "",
      mobile: info.mobile || "",
      location: info.location || "",
      headline: info.headline || "",
      profilePhoto: photo,
    },
    professionalHeadline: profile.professionalHeadline || "",
    professionalSummary: profile.professionalSummary || "",
    workExperience: Array.isArray(profile.workExperience) ? profile.workExperience : [],
    education: Array.isArray(profile.education) ? profile.education : [],
    projects: Array.isArray(profile.projects) ? profile.projects : [],
    certifications: Array.isArray(profile.certifications) ? profile.certifications : [],
    technicalSkills: Array.isArray(profile.technicalSkills) ? profile.technicalSkills : [],
    softSkills: Array.isArray(profile.softSkills) ? profile.softSkills : [],
    portfolioLinks: Array.isArray(profile.portfolioLinks) ? profile.portfolioLinks : [],
    measurableAchievements: Array.isArray(profile.measurableAchievements)
      ? profile.measurableAchievements
      : [],
    achievements: Array.isArray(profile.achievements) ? profile.achievements : [],
    references: Array.isArray(profile.references) ? profile.references : [],
    socialLinks: profile.socialLinks || {},
  };
}

export function buildShareablePortfolioHash(entry) {
  if (typeof window === "undefined" || !entry) return "";
  try {
    const compact = {
      t: entry.template || "wix-web-dev",
      c: entry.customizations || {},
      p: sanitizeShareProfile(entry.profile || {}),
      a: entry.publishedAt || "",
    };
    return encodeUtf8Base64Url(JSON.stringify(compact));
  } catch {
    return "";
  }
}

export function decodePortfolioShareHash(hashString) {
  if (typeof window === "undefined" || !hashString) return null;
  try {
    const clean = String(hashString).replace(/^#/, "");
    const params = new URLSearchParams(clean);
    const token = params.get("p");
    if (!token) return null;

    const parsed = JSON.parse(decodeUtf8Base64Url(token));
    if (!parsed || typeof parsed !== "object") return null;

    return {
      template: parsed.t || "wix-web-dev",
      customizations: parsed.c || {},
      profile: parsed.p || {},
      publishedAt: parsed.a || "",
      fromShareHash: true,
    };
  } catch {
    return null;
  }
}

export function getShareablePortfolioUrl(entry, origin = "") {
  if (!entry?.slug) return "";
  const base = origin || (typeof window !== "undefined" ? window.location.origin : "");
  const hashToken = buildShareablePortfolioHash(entry);
  return hashToken
    ? `${base}/p/${entry.slug}#p=${hashToken}`
    : `${base}/p/${entry.slug}`;
}

function createPortfolioId() {
  return `PF-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

export function getPortfolioCollection() {
  if (typeof window === "undefined") return { activePortfolioId: null, portfolios: [] };
  const key = getCollectionKey();
  if (!key) return { activePortfolioId: null, portfolios: [] };

  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.portfolios)) {
        return parsed;
      }
    }

    const legacyKey = getLegacyKey();
    const legacyRaw = legacyKey ? localStorage.getItem(legacyKey) : null;
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      const id = createPortfolioId();
      const migrated = {
        activePortfolioId: id,
        portfolios: [
          {
            id,
            title: legacy.customizations?.title || "My Professional Portfolio",
            selectedTemplate: legacy.selectedTemplate || "wix-web-dev",
            customizations: legacy.customizations || {},
            publicSlug: legacy.publicSlug || "",
            publishedAt: legacy.publishedAt || "",
            updatedAt: legacy.updatedAt || new Date().toISOString(),
            createdAt: legacy.updatedAt || new Date().toISOString(),
          },
        ],
      };
      localStorage.setItem(key, JSON.stringify(migrated));
      return migrated;
    }
  } catch (error) {
    console.error("Unable to read portfolios:", error);
  }

  return { activePortfolioId: null, portfolios: [] };
}

function savePortfolioCollection(collection) {
  if (typeof window === "undefined") return false;
  const key = getCollectionKey();
  if (!key) return false;
  try {
    localStorage.setItem(key, JSON.stringify(collection));
    return true;
  } catch {
    return false;
  }
}

export function createPortfolioVersion(initial = {}) {
  const collection = getPortfolioCollection();
  const now = new Date().toISOString();
  const item = {
    id: createPortfolioId(),
    title: initial.title || "My Professional Portfolio",
    selectedTemplate: initial.selectedTemplate || "wix-web-dev",
    customizations: initial.customizations || {},
    publicSlug: "",
    publishedAt: "",
    createdAt: now,
    updatedAt: now,
  };
  const next = {
    activePortfolioId: item.id,
    portfolios: [item, ...(collection.portfolios || [])],
  };
  savePortfolioCollection(next);
  return { portfolio: item, collection: next };
}

export function updatePortfolioVersion(portfolioId, patch) {
  const collection = getPortfolioCollection();
  const now = new Date().toISOString();
  const portfolios = (collection.portfolios || []).map((item) =>
    item.id === portfolioId ? { ...item, ...patch, updatedAt: now } : item
  );
  const next = {
    activePortfolioId: portfolioId,
    portfolios,
  };
  return savePortfolioCollection(next)?next:null;
}

export function duplicatePortfolioVersion(portfolioId) {
  const collection = getPortfolioCollection();
  const source = (collection.portfolios || []).find((p) => p.id === portfolioId);
  if (!source) return null;
  const now = new Date().toISOString();
  const copy = {
    ...source,
    id: createPortfolioId(),
    title: `${source.title || "Portfolio"} (Copy)`,
    publicSlug: "",
    publishedAt: "",
    createdAt: now,
    updatedAt: now,
  };
  const next = {
    activePortfolioId: copy.id,
    portfolios: [copy, ...(collection.portfolios || [])],
  };
  savePortfolioCollection(next);
  return { portfolio: copy, collection: next };
}

export function deletePortfolioVersion(portfolioId) {
  const collection = getPortfolioCollection();
  const remaining = (collection.portfolios || []).filter((p) => p.id !== portfolioId);
  const activePortfolioId =
    collection.activePortfolioId === portfolioId
      ? remaining[0]?.id || null
      : collection.activePortfolioId;
  const next = { activePortfolioId, portfolios: remaining };
  savePortfolioCollection(next);
  return next;
}

export function getPortfolioDraft() {
  const col = getPortfolioCollection();
  return (
    col.portfolios.find((p) => p.id === col.activePortfolioId) ||
    col.portfolios[0] ||
    null
  );
}

export function savePortfolioDraft(draft) {
  if (typeof window === "undefined") {
    return { success: false, message: "Browser storage unavailable." };
  }
  const key = getCollectionKey();
  if (!key) return { success: false, message: "Please sign in first." };

  const col = getPortfolioCollection();
  const targetId = col.activePortfolioId || col.portfolios[0]?.id;
  if (!targetId) {
    const { portfolio } = createPortfolioVersion({
      title: draft.customizations?.title || "My Professional Portfolio",
      selectedTemplate: draft.selectedTemplate,
      customizations: draft.customizations,
    });
    return { success: true, draft: portfolio };
  }

  const next = updatePortfolioVersion(targetId, {
    title: draft.customizations?.title || draft.title || "My Professional Portfolio",
    selectedTemplate: draft.selectedTemplate,
    customizations: draft.customizations,
    publicSlug: draft.publicSlug,
    publishedAt: draft.publishedAt,
  });
  const saved = next.portfolios.find((p) => p.id === targetId);
  return { success: true, draft: saved };
}

export function publishPublicPortfolio({
  portfolioId,
  profile,
  selectedTemplate,
  customizations,
}) {
  if (typeof window === "undefined") {
    return { success: false, message: "Browser storage unavailable." };
  }

  const member = getCurrentMember();
  if (!member?.id) {
    return { success: false, message: "Please sign in first." };
  }

  try {
    const existing = JSON.parse(
      localStorage.getItem(PUBLIC_PORTFOLIOS_KEY) || "{}"
    );
    const registry =
      existing && typeof existing === "object" && !Array.isArray(existing)
        ? existing
        : {};

    const baseName =
      customizations?.title || profile?.personalInfo?.fullName || member?.name || "portfolio";
    const idSuffix = toSlug(portfolioId || "main").slice(-4);
    const memberSuffix = toSlug(String(member.id)).slice(-6);
    let slug = `${toSlug(baseName)}-${idSuffix}-${memberSuffix}`;

    if (registry[slug] && registry[slug].memberId !== member.id) {
      slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    }

    const entry = {
      slug,
      portfolioId: portfolioId || null,
      memberId: member.id,
      template: selectedTemplate,
      customizations,
      profile,
      publishedAt: new Date().toISOString(),
    };

    registry[slug] = entry;
    localStorage.setItem(PUBLIC_PORTFOLIOS_KEY, JSON.stringify(registry));

    if (portfolioId) {
      updatePortfolioVersion(portfolioId, {
        title: customizations?.title || "My Professional Portfolio",
        selectedTemplate,
        customizations,
        publicSlug: slug,
        publishedAt: entry.publishedAt,
      });
    } else {
      savePortfolioDraft({
        selectedTemplate,
        customizations,
        publicSlug: slug,
        publishedAt: entry.publishedAt,
      });
    }

    return {
      success: true,
      slug,
      entry,
      shareHash: buildShareablePortfolioHash(entry),
    };
  } catch {
    return {
      success: false,
      message: "Unable to publish portfolio in browser storage.",
    };
  }
}

export function getPublicPortfolioBySlug(slug) {
  if (typeof window === "undefined" || !slug) return null;

  try {
    const raw = JSON.parse(
      localStorage.getItem(PUBLIC_PORTFOLIOS_KEY) || "{}"
    );
    if (!raw || typeof raw !== "object") return null;
    return raw[String(slug)] || null;
  } catch {
    return null;
  }
}

export function deletePortfolioDraft() {
  if (typeof window === "undefined") return false;
  const colKey = getCollectionKey();
  const legKey = getLegacyKey();
  if (colKey) localStorage.removeItem(colKey);
  if (legKey) localStorage.removeItem(legKey);
  return true;
}
