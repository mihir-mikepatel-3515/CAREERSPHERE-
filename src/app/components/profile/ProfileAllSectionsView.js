"use client";

import { useMemo, useState } from "react";
import { Pencil, Plus, Layers, CheckCircle2, ChevronDown } from "lucide-react";

const FIELD_LABEL_OVERRIDES = {
  fullName: "Full Name",
  email: "Email",
  mobile: "Mobile",
  location: "Location",
  headline: "Headline",
  dateOfBirth: "Date of Birth",
  gender: "Gender",
  profilePhoto: "Profile Photo",
  jobTitle: "Job Title",
  employmentType: "Employment Type",
  isCurrent: "Currently Working",
  isCurrentlyStudying: "Currently Studying",
  isOngoing: "Ongoing",
  willingToRelocate: "Willing to Relocate",
  fieldOfStudy: "Field of Study",
  institutionLocation: "Institution Location",
  gradeType: "Grade Type",
  yearsOfExperience: "Years of Experience",
  lastUsed: "Last Used",
  certificateName: "Certificate Name",
  certificateId: "Certificate ID",
  issuingOrganization: "Issuing Organization",
  achievementTitle: "Achievement",
  leadershipTitle: "Leadership Role",
  skillName: "Skill",
  projectName: "Project Name",
  sectionTitle: "Section Title",
  documentTitle: "Document Title",
  targetJobTitles: "Target Job Titles",
  preferredIndustries: "Preferred Industries",
  preferredLocations: "Preferred Locations",
  employmentTypes: "Employment Types",
  workMode: "Preferred Work Mode",
  careerLevel: "Career Level",
  salaryExpectation: "Expected Salary",
  salaryCurrency: "Salary Currency",
  noticePeriod: "Notice Period",
  additionalPreferences: "Other Preferences",
  customPlatform: "Custom Platform",
  url: "URL",
};

const TITLE_KEYS = [
  "jobTitle",
  "degree",
  "skillName",
  "projectName",
  "certificateName",
  "achievementTitle",
  "leadershipTitle",
  "title",
  "role",
  "language",
  "organization",
  "platform",
  "fullName",
  "sectionTitle",
  "documentTitle",
  "reason",
  "company",
  "institution",
];

const SUBTITLE_KEYS = [
  "company",
  "institution",
  "organization",
  "issuingOrganization",
  "category",
  "proficiency",
  "location",
  "startDate",
  "endDate",
  "impact",
  "url",
];

const IGNORED_KEYS = new Set(["id", "createdAt", "updatedAt"]);

function formatFieldLabel(key) {
  if (FIELD_LABEL_OVERRIDES[key]) return FIELD_LABEL_OVERRIDES[key];
  return String(key)
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (char) => char.toUpperCase())
    .trim();
}

function formatFieldValue(key, value) {
  if (value === null || value === undefined) return "";
  if (key === "profilePhoto") return value ? "Uploaded" : "";
  if (typeof value === "boolean") return value ? "Yes" : "";
  if (Array.isArray(value)) return value.filter(Boolean).join(", ");
  return String(value).trim();
}

function hasSectionData(value) {
  if (!value) return false;
  if (typeof value === "string") return Boolean(value.trim());
  if (Array.isArray(value)) {
    return value.some((item) => hasSectionData(item));
  }
  if (typeof value === "object") {
    return Object.entries(value).some(([key, nested]) => {
      if (IGNORED_KEYS.has(key)) return false;
      if (typeof nested === "boolean") return nested;
      return hasSectionData(nested);
    });
  }
  return false;
}

function getRecordHeading(record, index) {
  for (const key of TITLE_KEYS) {
    const val = formatFieldValue(key, record?.[key]);
    if (val) return val;
  }
  return `Record ${index + 1}`;
}

function getRecordSubheading(record, heading) {
  const parts = [];
  for (const key of SUBTITLE_KEYS) {
    const val = formatFieldValue(key, record?.[key]);
    if (val && val !== heading && !parts.includes(val)) {
      parts.push(val);
    }
    if (parts.length >= 2) break;
  }
  return parts.join(" • ");
}

function renderObjectEntries(obj) {
  const entries = Object.entries(obj || {})
    .filter(([key]) => !IGNORED_KEYS.has(key))
    .map(([key, val]) => ({
      key,
      label: formatFieldLabel(key),
      value: formatFieldValue(key, val),
    }))
    .filter((entry) => entry.value);

  if (entries.length === 0) return null;

  return (
    <dl className="cs-all-profile-fields">
      {entries.map((entry) => (
        <div className="cs-all-profile-field-row" key={entry.key}>
          <dt>{entry.label}</dt>
          <dd>{entry.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function ProfileAllSectionsView({
  profile = {},
  steps = [],
  initialFilterMode = "all",
  onEditAll,
  onEditSection,
}) {
  const [filterMode, setFilterMode] = useState(initialFilterMode);
  const [prevInitialMode, setPrevInitialMode] = useState(initialFilterMode);
  const [openStepId, setOpenStepId] = useState(null);

  if (prevInitialMode !== initialFilterMode) {
    setPrevInitialMode(initialFilterMode);
    setFilterMode(initialFilterMode);
    setOpenStepId(null);
  }

  const sectionItems = useMemo(() => {
    return steps.map((step) => {
      const sectionKey = step.section;
      const rawValue = sectionKey ? profile?.[sectionKey] : null;
      const value =
        sectionKey === "professionalHeadline" && !hasSectionData(rawValue)
          ? profile?.personalInfo?.headline || ""
          : rawValue;
      const filled = hasSectionData(value);
      return { step, sectionKey, value, filled };
    });
  }, [steps, profile]);

  const filledItems = useMemo(
    () => sectionItems.filter((item) => item.filled),
    [sectionItems]
  );

  const emptyItems = useMemo(
    () => sectionItems.filter((item) => !item.filled),
    [sectionItems]
  );

  const visibleItems =
    filterMode === "filled"
      ? filledItems
      : filterMode === "empty"
        ? emptyItems
        : sectionItems;

  const effectiveOpenId = openStepId || null;

  function toggleAccordion(stepId) {
    setOpenStepId((prev) => {
      const current = prev === null ? effectiveOpenId : prev;
      return current === stepId ? "" : stepId;
    });
  }

  return (
    <section
      id="all-profile-information"
      className="cs-all-profile-card"
      aria-label="All saved profile information"
    >
      <div className="cs-all-profile-header">
        <div>
          <span className="cs-completion-eyebrow">MASTER PROFILE DIRECTORY</span>
          <h2>
            {filterMode === "empty"
              ? "Remaining Profile Information"
              : filterMode === "filled"
                ? "Saved Profile Information"
                : "All Profile Information"}
          </h2>
          <p>
            Click any section below to inspect its details, or click Edit to update pre-populated fields.
          </p>
        </div>

        <button
          type="button"
          className="cs-all-profile-edit-main"
          onClick={onEditAll}
        >
          <Pencil size={16} />
          Edit Information
        </button>
      </div>

      <div className="cs-all-profile-toolbar">
        <div className="cs-all-profile-filters" role="tablist" aria-label="Filter sections">
          <button
            type="button"
            className={filterMode === "all" ? "is-active" : ""}
            onClick={() => {
              setFilterMode("all");
              setOpenStepId(null);
            }}
          >
            All Information ({sectionItems.length})
          </button>
          <button
            type="button"
            className={filterMode === "filled" ? "is-active" : ""}
            onClick={() => {
              setFilterMode("filled");
              setOpenStepId(null);
            }}
          >
            Saved ({filledItems.length})
          </button>
          <button
            type="button"
            className={filterMode === "empty" ? "is-active" : ""}
            onClick={() => {
              setFilterMode("empty");
              setOpenStepId(null);
            }}
          >
            Remaining ({emptyItems.length})
          </button>
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <div className="cs-all-profile-empty-state">
          <Layers size={24} />
          <p>
            {filterMode === "empty"
              ? "Every Master Profile section already has saved information."
              : "No saved profile information yet."}
          </p>
          <span>
            {filterMode === "empty"
              ? "Switch to Saved or All Information to review or update any section."
              : "Add details manually, paste career text, or upload a resume to populate your Master Profile."}
          </span>
        </div>
      ) : (
        <div className="cs-all-profile-accordion-list">
          {visibleItems.map(({ step, value, filled }) => {
            const isOpen = effectiveOpenId === step.id;
            return (
              <article
                className={`cs-all-profile-accordion ${isOpen ? "is-open" : ""}`}
                key={step.id}
              >
                <div className="cs-all-profile-accordion-bar">
                  <button
                    type="button"
                    className="cs-all-profile-accordion-trigger"
                    aria-expanded={isOpen}
                    aria-controls={`profile-section-${step.id}`}
                    onClick={() => toggleAccordion(step.id)}
                  >
                    <div className="cs-all-profile-accordion-title">
                      <span className="cs-all-profile-category">{step.category}</span>
                      <h3>{step.title}</h3>
                      {filled ? (
                        <span className="cs-all-profile-saved">
                          <CheckCircle2 size={13} /> Saved
                        </span>
                      ) : (
                        <span className="cs-all-profile-pending">Not Added</span>
                      )}
                    </div>
                    <ChevronDown
                      size={17}
                      className={`cs-accordion-chevron ${isOpen ? "is-open" : ""}`}
                    />
                  </button>

                  <button
                    type="button"
                    className="cs-all-profile-edit-btn"
                    onClick={() => onEditSection?.(step.id)}
                  >
                    {filled ? <Pencil size={14} /> : <Plus size={14} />}
                    {filled ? "Edit" : "Add"}
                  </button>
                </div>

                <div
                  id={`profile-section-${step.id}`}
                  className={`cs-all-profile-accordion-collapse ${isOpen ? "is-open" : ""}`}
                  aria-hidden={!isOpen}
                >
                  <div className="cs-all-profile-accordion-body">
                    {!filled && (
                      <p className="cs-all-profile-empty-note">{step.description}</p>
                    )}

                    {filled && typeof value === "string" && (
                      <p className="cs-all-profile-text">{value}</p>
                    )}

                    {filled && !Array.isArray(value) && value && typeof value === "object" && (
                      renderObjectEntries(value)
                    )}

                    {filled && Array.isArray(value) && (
                      <div className="cs-all-profile-records">
                        {value.map((record, index) => {
                          if (!record || typeof record !== "object") {
                            return (
                              <div className="cs-all-profile-record" key={index}>
                                <p>{String(record)}</p>
                              </div>
                            );
                          }
                          const heading = getRecordHeading(record, index);
                          const subheading = getRecordSubheading(record, heading);
                          return (
                            <div
                              className="cs-all-profile-record"
                              key={record.id || index}
                            >
                              <div className="cs-all-profile-record-title">
                                <strong>{heading}</strong>
                                {subheading && <span>{subheading}</span>}
                              </div>
                              {renderObjectEntries(record)}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
