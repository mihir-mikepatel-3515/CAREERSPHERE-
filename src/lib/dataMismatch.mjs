const PLACEHOLDER_RE =
  /\b(lorem ipsum|your name|john doe|jane doe|example\.com|xyz company|abc corp|test user|sample|tbd|n\/a)\b/i;

function norm(val) {
  return String(val || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function sameText(a, b) {
  const na = norm(a);
  const nb = norm(b);
  if (!na || !nb) return true;
  if (na === nb) return true;
  // Equivalent year/month dates (e.g. "2022" vs "May 2022")
  if (/^\d{4}$/.test(na) && nb.endsWith(na)) return true;
  if (/^\d{4}$/.test(nb) && na.endsWith(nb)) return true;
  return false;
}

function parseDateSafe(val) {
  if (!val || /present|current/i.test(String(val))) return null;
  const str = String(val).trim();
  const yearOnly = str.match(/^(\d{4})$/);
  if (yearOnly) return Date.UTC(Number(yearOnly[1]), 0, 1);
  const ts = Date.parse(str);
  return Number.isFinite(ts) ? ts : null;
}

/**
 * Compares incoming proposals or document snapshot against the authenticated user's
 * approved Master Profile and detects factual mismatches, contradictions, overlaps,
 * placeholders, and invalid dates.
 */
export function detectDataMismatches(incoming, approvedProfile = {}) {
  const conflicts = [];
  if (!incoming || !approvedProfile || typeof approvedProfile !== "object") {
    return { hasBlockingConflicts: false, conflicts };
  }

  const savedInfo = approvedProfile.personalInfo || {};
  const savedName = String(savedInfo.fullName || "").trim();
  const savedSummary = String(approvedProfile.professionalSummary || "").trim();
  const savedExp = Array.isArray(approvedProfile.workExperience) ? approvedProfile.workExperience : [];
  const savedEdu = Array.isArray(approvedProfile.education) ? approvedProfile.education : [];

  const list = Array.isArray(incoming) ? incoming : null;

  if (list) {
    // 1. Check proposals against approved Master Profile
    for (const item of list) {
      const path = item?.path || item?.section || "";
      const val = item?.proposedValue;
      const uid = item?._uid || path;

      if (path === "personalInfo.fullName" && savedName && typeof val === "string" && val.trim() && !sameText(savedName, val)) {
        conflicts.push({
          id: `mismatch-name-${uid}`,
          uid,
          path,
          fieldLabel: "Full Name",
          currentValue: savedName,
          newValue: val.trim(),
          reason: "Incoming full name differs from your approved Master Profile identity.",
          severity: "critical",
        });
      }

      if (path === "professionalSummary" && typeof val === "string" && val.trim()) {
        if (savedName && /\b[A-Z][a-z]+\s+[A-Z][a-z]+\b/.test(val)) {
          const first = savedName.split(/\s+/)[0];
          const mentionsSaved = val.toLowerCase().includes(first.toLowerCase());
          const hasAnotherIntro = /\b(?:my name is|i am|summary for)\s+([A-Z][a-z]+\s+[A-Z][a-z]+)/i.exec(val);
          if (hasAnotherIntro && !sameText(hasAnotherIntro[1], savedName) && !mentionsSaved) {
            conflicts.push({
              id: `mismatch-summary-identity-${uid}`,
              uid,
              path,
              fieldLabel: "Professional Summary",
              currentValue: savedSummary || "(empty)",
              newValue: val.trim(),
              reason: `Summary mentions a different name (${hasAnotherIntro[1]}) than your Master Profile (${savedName}).`,
              severity: "critical",
            });
          }
        }
        if (savedSummary && !sameText(savedSummary, val)) {
          conflicts.push({
            id: `mismatch-summary-${uid}`,
            uid,
            path,
            fieldLabel: "Professional Summary",
            currentValue: savedSummary,
            newValue: val.trim(),
            reason: "New professional summary differs from your currently approved summary.",
            severity: "warning",
          });
        }
      }

      if (path === "workExperience" && val && typeof val === "object") {
        const strAll = `${val.company || ""} ${val.jobTitle || ""} ${val.responsibilities || ""}`;
        if (PLACEHOLDER_RE.test(strAll)) {
          conflicts.push({
            id: `mismatch-placeholder-exp-${uid}`,
            uid,
            path,
            fieldLabel: "Work Experience",
            currentValue: "(none)",
            newValue: `${val.jobTitle || ""} at ${val.company || ""}`.trim(),
            reason: "Contains placeholder-looking text that should be reviewed.",
            severity: "warning",
          });
        }
        const sTs = parseDateSafe(val.startDate);
        const eTs = parseDateSafe(val.endDate);
        if (sTs !== null && eTs !== null && sTs > eTs) {
          conflicts.push({
            id: `mismatch-date-exp-${uid}`,
            uid,
            path,
            fieldLabel: "Employment Dates",
            currentValue: `${val.startDate} – ${val.endDate}`,
            newValue: `${val.startDate} – ${val.endDate}`,
            reason: "Start date is later than end date.",
            severity: "critical",
          });
        }
        // Overlap warning with existing workExperience
        if (sTs !== null) {
          const endBound = eTs ?? Date.now();
          for (const prev of savedExp) {
            if (sameText(prev.company, val.company) && sameText(prev.jobTitle, val.jobTitle)) continue;
            const ps = parseDateSafe(prev.startDate);
            const pe = parseDateSafe(prev.endDate) ?? Date.now();
            if (ps !== null && sTs <= pe && ps <= endBound) {
              conflicts.push({
                id: `mismatch-overlap-exp-${uid}`,
                uid,
                path,
                fieldLabel: "Overlapping Experience",
                currentValue: `${prev.jobTitle || "Role"} at ${prev.company || "Company"}`,
                newValue: `${val.jobTitle || "Role"} at ${val.company || "Company"}`,
                reason: "Employment dates overlap with an existing experience entry.",
                severity: "warning",
              });
              break;
            }
          }
        }
      }

      if (path === "education" && val && typeof val === "object") {
        const strAll = `${val.institution || ""} ${val.degree || ""}`;
        if (PLACEHOLDER_RE.test(strAll)) {
          conflicts.push({
            id: `mismatch-placeholder-edu-${uid}`,
            uid,
            path,
            fieldLabel: "Education",
            currentValue: "(none)",
            newValue: `${val.degree || ""} · ${val.institution || ""}`.trim(),
            reason: "Contains placeholder-looking institution or degree text.",
            severity: "warning",
          });
        }
        for (const prev of savedEdu) {
          if (sameText(prev.degree, val.degree) && prev.institution && val.institution && !sameText(prev.institution, val.institution)) {
            conflicts.push({
              id: `mismatch-edu-inst-${uid}`,
              uid,
              path,
              fieldLabel: "Educational Institution",
              currentValue: prev.institution,
              newValue: val.institution,
              reason: `Different institution for ${val.degree || "degree"} compared to Master Profile.`,
              severity: "warning",
            });
            break;
          }
        }
      }
    }
  } else {
    // 2. Check full snapshot object (Resume / Cover Letter / Portfolio) against Master Profile
    const snapName = String(incoming.personalInfo?.fullName || "").trim();
    if (savedName && snapName && !sameText(savedName, snapName)) {
      conflicts.push({
        id: "mismatch-snapshot-name",
        path: "personalInfo.fullName",
        fieldLabel: "Full Name",
        currentValue: savedName,
        newValue: snapName,
        reason: "Document header name differs from your approved Master Profile.",
        severity: "critical",
      });
    }
    const snapSummary = String(incoming.professionalSummary || "").trim();
    if (savedName && snapSummary) {
      const hasAnotherIntro = /\b(?:my name is|i am|summary for)\s+([A-Z][a-z]+\s+[A-Z][a-z]+)/i.exec(snapSummary);
      if (hasAnotherIntro && !sameText(hasAnotherIntro[1], savedName)) {
        conflicts.push({
          id: "mismatch-snapshot-summary-identity",
          path: "professionalSummary",
          fieldLabel: "Professional Summary",
          currentValue: savedSummary || "(empty)",
          newValue: snapSummary,
          reason: `Summary references ${hasAnotherIntro[1]}, which conflicts with ${savedName}.`,
          severity: "critical",
        });
      }
    }
  }

  return {
    hasBlockingConflicts: conflicts.some((c) => c.severity === "critical"),
    conflicts,
  };
}
