"use client";

import { useMemo, useState } from "react";
import {
  Award,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  FolderOpen,
  ListChecks,
  Pencil,
  Plus,
  UserRound,
  Wrench,
} from "lucide-react";

import { PROFILE_STEP_GROUPS } from "@/lib/profileSteps";

const FIELD_LABEL_OVERRIDES = {
  fullName: "Full Name",
  email: "Email",
  mobile: "Mobile",
  location: "Location",
  headline: "Headline",
  dateOfBirth: "Date of Birth",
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
  workModes: "Work Modes",
  workMode: "Preferred Work Mode",
  careerLevel: "Career Level",
  salaryExpectation: "Expected Salary",
  expectedSalary: "Expected Salary",
  salaryCurrency: "Salary Currency",
  noticePeriod: "Notice Period",
  additionalPreferences: "Other Preferences",
  customPlatform: "Custom Platform",
  url: "URL",
};

const IGNORED_KEYS = new Set([
  "id",
  "createdAt",
  "updatedAt",
  "deletedAt",
]);

const CATEGORY_ICONS = {
  "basic-profile": UserRound,
  "career-history": Briefcase,
  "skills-expertise": Wrench,
  "career-evidence": FolderOpen,
  "professional-identity": Award,
  "final-details": ListChecks,
};

function formatFieldLabel(key) {
  if (FIELD_LABEL_OVERRIDES[key]) return FIELD_LABEL_OVERRIDES[key];
  return String(key)
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (char) => char.toUpperCase())
    .trim();
}

function hasSavedValue(value, key = "") {
  if (value === null || value === undefined) return false;
  if (key === "profilePhoto") return Boolean(value);
  if (typeof value === "string") return Boolean(value.trim());
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value === "boolean") return value;
  if (Array.isArray(value)) return value.some((item) => hasSavedValue(item));
  if (typeof value === "object") {
    return Object.entries(value).some(
      ([nestedKey, nestedValue]) =>
        !IGNORED_KEYS.has(nestedKey) &&
        hasSavedValue(nestedValue, nestedKey)
    );
  }
  return false;
}

function displayPrimitive(value, key = "") {
  if (!hasSavedValue(value, key)) return "";
  if (key === "profilePhoto") return "Uploaded";
  if (typeof value === "boolean") return value ? "Yes" : "";
  return String(value).trim();
}

function collectSavedEntries(value, prefix = "") {
  if (value === null || value === undefined) return [];

  if (Array.isArray(value)) {
    return value.flatMap((item, index) => {
      const nestedPrefix = prefix
        ? prefix + " " + (index + 1)
        : "Item " + (index + 1);

      if (
        item !== null &&
        typeof item === "object" &&
        !Array.isArray(item)
      ) {
        return collectSavedEntries(item, nestedPrefix);
      }

      const formattedValue = displayPrimitive(item);
      if (!formattedValue) return [];

      if (prefix) {
        return [{
          key: nestedPrefix,
          label: nestedPrefix,
          value: formattedValue,
        }];
      }

      return [{
        key: nestedPrefix,
        label: "Item " + (index + 1),
        value: formattedValue,
      }];
    });
  }

  if (typeof value === "object") {
    return Object.entries(value).flatMap(([key, nestedValue]) => {
      if (IGNORED_KEYS.has(key) || !hasSavedValue(nestedValue, key)) {
        return [];
      }

      const label = formatFieldLabel(key);
      const nestedPrefix = prefix ? prefix + " / " + label : label;

      if (key === "profilePhoto") {
        return [{ key: nestedPrefix, label: nestedPrefix, value: "Uploaded" }];
      }

      if (nestedValue && typeof nestedValue === "object") {
        return collectSavedEntries(nestedValue, nestedPrefix);
      }

      const formattedValue = displayPrimitive(nestedValue, key);
      return formattedValue
        ? [{ key: nestedPrefix, label: nestedPrefix, value: formattedValue }]
        : [];
    });
  }

  const formattedValue = displayPrimitive(value);
  return formattedValue
    ? [{
        key: prefix || "value",
        label: prefix || "Value",
        value: formattedValue,
      }]
    : [];
}

function SavedFieldList({ value, sectionTitle }) {
  const entries =
    typeof value === "string"
      ? [{ key: sectionTitle, label: sectionTitle, value: value.trim() }]
      : collectSavedEntries(value);

  const savedEntries = entries.filter((entry) => entry.value);
  if (savedEntries.length === 0) return null;

  return (
    <dl className="cs-master-profile-fields">
      {savedEntries.map((entry, index) => (
        <div
          className="cs-master-profile-field"
          key={entry.key + "-" + index}
        >
          <dt>{entry.label}</dt>
          <dd>{entry.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function getSectionValue(profile, step) {
  const rawValue = step.section ? profile?.[step.section] : null;
  if (
    step.section === "professionalHeadline" &&
    !hasSavedValue(rawValue)
  ) {
    return profile?.personalInfo?.headline || "";
  }
  return rawValue;
}

export default function ProfileAllSectionsView({
  profile = {},
  steps = [],
  completion = 0,
  onEditAll,
  onEditSection,
}) {
  const [openStepByCategory, setOpenStepByCategory] = useState({});
  const [openCategories, setOpenCategories] = useState({});

  const sectionItems = useMemo(
    () =>
      steps.map((step) => {
        const value = getSectionValue(profile, step);
        return {
          step,
          value,
          filled: hasSavedValue(value),
        };
      }),
    [steps, profile]
  );

  const sectionGroups = useMemo(
    () =>
      PROFILE_STEP_GROUPS.map((group) => ({
        ...group,
        sections: group.steps
          .map((stepId) =>
            sectionItems.find((item) => item.step.id === stepId)
          )
          .filter(Boolean),
      })),
    [sectionItems]
  );

  const completedCount = sectionItems.filter((item) => item.filled).length;
  const remainingCount = Math.max(0, sectionItems.length - completedCount);
  const completionPercent = Math.min(
    100,
    Math.max(0, Number(completion) || 0)
  );

  function toggleSection(categoryId, stepId) {
    setOpenStepByCategory((current) => ({
      ...current,
      [categoryId]: current[categoryId] === stepId ? null : stepId,
    }));
  }

  function toggleCategory(categoryId) {
    setOpenCategories((current) => ({
      ...current,
      [categoryId]: !current[categoryId],
    }));
  }

  return (
    <section
      id="all-profile-information"
      className="cs-master-profile-view"
      aria-labelledby="master-profile-title"
    >
      <header className="cs-master-profile-header">
        <div className="cs-master-profile-intro">
          <span className="cs-master-profile-eyebrow">CAREER PROFILE</span>
          <h1 id="master-profile-title">Master Profile</h1>
          <p>
            Keep your experience, skills, and career goals ready for every
            application.
          </p>
        </div>

        <button
          type="button"
          className="cs-master-profile-edit-all"
          onClick={onEditAll}
        >
          <Pencil size={15} aria-hidden="true" />
          Edit profile
        </button>

        <div className="cs-master-profile-progress">
          <div className="cs-master-profile-progress-heading">
            <span>Profile completion</span>
            <strong>{completionPercent}%</strong>
          </div>
          <div
            className="cs-master-profile-progress-track"
            role="progressbar"
            aria-label="Profile completion"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={completionPercent}
          >
            <span style={{ width: completionPercent + "%" }} />
          </div>
          <div className="cs-master-profile-progress-counts">
            <span>{completedCount} sections saved</span>
            <span>{remainingCount} remaining</span>
          </div>
        </div>
      </header>

      <div className="cs-master-profile-groups">
        {sectionGroups.map((group) => {
          const CategoryIcon = CATEGORY_ICONS[group.id] || ListChecks;
          const groupCompleted = group.sections.filter(
            (item) => item.filled
          ).length;
          const isCategoryOpen = Boolean(openCategories[group.id]);
          const categoryTitleId = "master-profile-category-" + group.id;
          const categoryTriggerId = "master-profile-category-trigger-" + group.id;
          const categoryPanelId = "master-profile-category-panel-" + group.id;

          return (
            <section
              className={
                "cs-master-profile-category" +
                (isCategoryOpen ? " is-open" : "")
              }
              key={group.id}
              aria-labelledby={categoryTitleId}
            >
              <button
                type="button"
                id={categoryTriggerId}
                className="cs-master-profile-category-trigger"
                aria-expanded={isCategoryOpen}
                aria-controls={categoryPanelId}
                onClick={() => toggleCategory(group.id)}
              >
                <span className="cs-master-profile-category-icon">
                  <CategoryIcon size={17} aria-hidden="true" />
                </span>
                <span className="cs-master-profile-category-copy">
                  <span
                    id={categoryTitleId}
                    className="cs-master-profile-category-title"
                    role="heading"
                    aria-level="2"
                  >
                    {group.title}
                  </span>
                  <span className="cs-master-profile-category-description">
                    {group.description}
                  </span>
                </span>
                <span className="cs-master-profile-category-count">
                  {groupCompleted}/{group.sections.length} saved
                </span>
                <ChevronDown
                  size={18}
                  className={
                    "cs-master-profile-category-chevron" +
                    (isCategoryOpen ? " is-open" : "")
                  }
                  aria-hidden="true"
                />
              </button>

              <div
                id={categoryPanelId}
                className={
                  "cs-master-profile-category-collapse" +
                  (isCategoryOpen ? " is-open" : "")
                }
                role="region"
                aria-labelledby={categoryTriggerId}
                aria-hidden={!isCategoryOpen}
                inert={!isCategoryOpen}
              >
                <div className="cs-master-profile-category-body">
                  <div className="cs-master-profile-accordion-list">
                    {group.sections.map(({ step, value, filled }) => {
                      const isOpen = openStepByCategory[group.id] === step.id;
                      const panelId = "master-profile-panel-" + step.id;
                      const triggerId = "master-profile-trigger-" + step.id;

                      return (
                        <article
                          className={
                            "cs-master-profile-accordion" +
                            (isOpen ? " is-open" : "") +
                            (filled ? " is-saved" : " is-empty")
                          }
                          key={step.id}
                        >
                          <div className="cs-master-profile-accordion-bar">
                            <button
                              type="button"
                              id={triggerId}
                              className="cs-master-profile-accordion-trigger"
                              aria-expanded={isOpen}
                              aria-controls={panelId}
                              onClick={() => toggleSection(group.id, step.id)}
                            >
                              <span className="cs-master-profile-section-title">
                                {step.title}
                              </span>
                              <span
                                className={
                                  "cs-master-profile-status" +
                                  (filled ? " is-saved" : "")
                                }
                              >
                                {filled ? (
                                  <CheckCircle2 size={14} aria-hidden="true" />
                                ) : null}
                                {filled ? "Saved" : "Not Added"}
                              </span>
                              <ChevronDown
                                size={17}
                                className={
                                  "cs-master-profile-chevron" +
                                  (isOpen ? " is-open" : "")
                                }
                                aria-hidden="true"
                              />
                            </button>
                          </div>

                          <div
                            id={panelId}
                            className={
                              "cs-master-profile-accordion-collapse" +
                              (isOpen ? " is-open" : "")
                            }
                            role="region"
                            aria-labelledby={triggerId}
                            aria-hidden={!isOpen}
                            inert={!isOpen}
                          >
                            <div className="cs-master-profile-accordion-body">
                              {filled ? (
                                <>
                                  <SavedFieldList
                                    value={value}
                                    sectionTitle={step.title}
                                  />
                                  <button
                                    type="button"
                                    className="cs-master-profile-action is-edit"
                                    onClick={() => onEditSection?.(step.id)}
                                  >
                                    <Pencil size={14} aria-hidden="true" />
                                    Edit
                                  </button>
                                </>
                              ) : (
                                <>
                                  <p className="cs-master-profile-guidance">
                                    {step.description}
                                  </p>
                                  <button
                                    type="button"
                                    className="cs-master-profile-action is-add"
                                    onClick={() => onEditSection?.(step.id)}
                                  >
                                    <Plus size={15} aria-hidden="true" />
                                    Add {step.title}
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>
          );
        })}
      </div>
      {remainingCount > 0 && (
        <footer className="cs-remaining-details">
          <strong>{remainingCount} {remainingCount === 1 ? "section" : "sections"} remaining</strong>
          <button type="button" onClick={() => onEditSection(sectionItems.find(item => !item.filled).step.id)}>
            <Plus size={16} /> Add Remaining Details
          </button>
        </footer>
      )}
    </section>
  );
}
