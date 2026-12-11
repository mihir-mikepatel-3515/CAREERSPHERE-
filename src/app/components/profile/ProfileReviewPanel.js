
"use client";

import { useState } from "react";
import "./ProfileReviewPanel.css";
import {
  Check,
  X,
  AlertCircle,
  Plus,
  Pencil,
  Trash2,
  Minus,
  HelpCircle,
  Edit3,
} from "lucide-react";

const ACTION_CONFIG = {
  ADD: { label: "New information", icon: Plus, className: "add" },
  UPDATE: { label: "Information update", icon: Pencil, className: "update" },
  DELETE: { label: "Remove information", icon: Trash2, className: "delete" },
  UNCHANGED: { label: "No changes", icon: Minus, className: "unchanged" },
  NEEDS_CLARIFICATION: {
    label: "Needs clarification",
    icon: HelpCircle,
    className: "clarification",
  },
};

const ARRAY_SECTIONS = [
  "workExperience",
  "education",
  "internshipsTraining",
  "careerGapsTransitions",
  "technicalSkills",
  "softSkills",
  "industryExperience",
  "managementLeadership",
  "projects",
  "certifications",
  "achievements",
  "measurableAchievements",
  "publicationsResearch",
  "volunteerExperience",
  "languages",
  "professionalMemberships",
  "portfolioLinks",
  "additionalInformation",
  "references",
  "customResumeSections",
  "supportingDocuments",
];

const REQUIRED_FIELDS = {
  workExperience: ["jobTitle", "company", "startDate", "description"],
  education: ["degree", "institution", "startDate"],
  internshipsTraining: ["title", "organization"],
  industryExperience: ["industry", "jobTitle", "organization"],
  managementLeadership: ["leadershipTitle", "organization"],
  projects: ["projectName", "description"],
  certifications: ["name", "issuingOrganization"],
  technicalSkills: ["name"],
  softSkills: ["name"],
};

const SECTION_EDITABLE_FIELDS = {
  education: [
    "degree",
    "fieldOfStudy",
    "institution",
    "institutionLocation",
    "country",
    "startDate",
    "endDate",
    "grade",
  ],
  workExperience: [
    "company",
    "jobTitle",
    "location",
    "startDate",
    "endDate",
    "responsibilities",
    "description",
  ],
  projects: [
    "projectName",
    "role",
    "technologies",
    "projectUrl",
    "startDate",
    "endDate",
    "description",
  ],
  technicalSkills: [
    "skillName",
    "name",
    "proficiency",
    "yearsOfExperience",
  ],
  softSkills: [
    "skillName",
    "name",
    "proficiency",
    "yearsOfExperience",
  ],
  industryExperience: [
    "industry",
    "jobTitle",
    "organization",
    "location",
    "startDate",
    "endDate",
    "description",
    "responsibilities",
  ],
  managementLeadership: [
    "leadershipTitle",
    "organization",
    "teamSize",
    "startDate",
    "endDate",
    "responsibilities",
    "description",
  ],
  certifications: [
    "name",
    "issuingOrganization",
    "issueDate",
    "expiryDate",
    "credentialId",
    "credentialUrl",
    "description",
  ],
  careerGapsTransitions: [
    "type",
    "startDate",
    "endDate",
    "reason",
    "description",
  ],
  careerPreferences: [
    "desiredJobTitle",
    "preferredIndustry",
    "employmentType",
    "workMode",
    "preferredLocation",
    "expectedSalary",
    "noticePeriod",
    "careerGoals",
  ],
  personalInfo: [
    "fullName",
    "email",
    "mobile",
    "phone",
    "location",
    "address",
    "dateOfBirth",
    "nationality",
    "headline",
    "profilePhoto",
    "linkedin",
    "github",
    "website",
  ],
};

const FIELD_LABELS = {
  jobTitle: "Job title",
  company: "Company / organization",
  startDate: "Start date",
  endDate: "End date",
  description: "Description",
  responsibilities: "Responsibilities",
  degree: "Degree / qualification",
  fieldOfStudy: "Field of study",
  institution: "Institution",
  institutionLocation: "Institution location",
  country: "Country",
  grade: "Grade / result",
  title: "Title",
  organization: "Organization",
  industry: "Industry",
  leadershipTitle: "Leadership title",
  teamSize: "Team size",
  projectName: "Project name",
  projectUrl: "Project URL",
  technologies: "Technologies",
  role: "Role",
  skillName: "Skill name",
  name: "Name",
  proficiency: "Proficiency",
  yearsOfExperience: "Years of experience",
  issuingOrganization: "Issuing organization",
  issueDate: "Issue date",
  expiryDate: "Expiry date",
  credentialId: "Credential ID",
  credentialUrl: "Credential URL",
  location: "Location",
  fullName: "Full name",
  email: "Email",
  mobile: "Mobile",
  phone: "Phone",
  address: "Address",
  dateOfBirth: "Date of birth",
  nationality: "Nationality",
  headline: "Professional headline",
  linkedin: "LinkedIn URL",
  github: "GitHub URL",
  website: "Website",
  type: "Type",
  reason: "Reason",
  desiredJobTitle: "Desired job title",
  preferredIndustry: "Preferred industry",
  employmentType: "Employment type",
  workMode: "Work mode",
  preferredLocation: "Preferred location",
  expectedSalary: "Expected salary",
  noticePeriod: "Notice period",
  careerGoals: "Career goals",
};

const LONG_TEXT_FIELDS = [
  "description",
  "responsibilities",
  "careerGoals",
  "reason",
  "address",
];

function getFieldLabel(field) {
  return (
    FIELD_LABELS[field] ||
    field
      .replace(/([A-Z])/g, " $1")
      .replace(/^./, (char) => char.toUpperCase())
  );
}

function formatValue(value) {
  if (value === null || value === undefined || value === "") {
    return "Not provided";
  }

  if (typeof value === "boolean") return value ? "Yes" : "No";

  if (Array.isArray(value)) {
    return value.length ? value.map(formatValue).join(", ") : "Not provided";
  }

  if (typeof value === "object") {
    return Object.entries(value)
      .filter(
        ([key, item]) =>
          !["id", "createdAt", "updatedAt"].includes(key) &&
          item !== null &&
          item !== undefined &&
          item !== ""
      )
      .map(([key, item]) => `${getFieldLabel(key)}: ${formatValue(item)}`)
      .join("\n");
  }

  return String(value);
}

function getSectionKey(proposal) {
  const aliases = {
    "personal information": "personalInfo",
    "work experience": "workExperience",
    "industry experience": "industryExperience",
    "management and leadership": "managementLeadership",
    "management leadership": "managementLeadership",
    "career preferences": "careerPreferences",
  };

  for (const candidate of [
    proposal.section,
    proposal.path,
    proposal.field,
    proposal.fieldLabel,
  ]) {
    if (!candidate) continue;

    const first = String(candidate)
      .trim()
      .toLowerCase()
      .replace(/[_-]/g, " ")
      .split(".")[0]
      .trim();

    if (aliases[first]) return aliases[first];

    const compact = first.replace(/\s/g, "");

    const allSections = [
      ...Object.keys(REQUIRED_FIELDS),
      ...ARRAY_SECTIONS,
      ...Object.keys(SECTION_EDITABLE_FIELDS),
    ];

    const match = allSections.find(
      (key) => key.toLowerCase() === compact
    );

    if (match) return match;

    if (first === "personalinfo") return "personalInfo";
  }

  return proposal.section || proposal.path || "";
}

function getClarificationFields(proposal) {
  const section = getSectionKey(proposal);

  const predefined = SECTION_EDITABLE_FIELDS[section] || [];

  const proposedValue =
    proposal.proposedValue &&
    typeof proposal.proposedValue === "object" &&
    !Array.isArray(proposal.proposedValue)
      ? Object.keys(proposal.proposedValue)
      : [];

  const fields = [...new Set([...predefined, ...proposedValue])];

  if (fields.length) return fields;

  if (section === "personalInfo") {
    return ["fullName", "email", "mobile", "location"];
  }

  if (proposal.proposedValue !== undefined &&
      proposal.proposedValue !== null) {
    return ["value"];
  }

  return REQUIRED_FIELDS[section] || ["value"];
}

function getApprovalIssue(proposal) {
  if (proposal.action === "UNCHANGED") {
    return "This information is already present in your profile.";
  }

  if (proposal.action === "NEEDS_CLARIFICATION") {
    return "Complete or correct the required fields below.";
  }

  const section = getSectionKey(proposal);
  const required = REQUIRED_FIELDS[section];

  if (!ARRAY_SECTIONS.includes(section)) return "";

  if (
    !proposal.proposedValue ||
    typeof proposal.proposedValue !== "object" ||
    Array.isArray(proposal.proposedValue)
  ) {
    return "This suggestion needs a structured record.";
  }

  if (!required) return "";

  const missing = required.filter(
    (key) => !String(proposal.proposedValue[key] ?? "").trim()
  );

  return missing.length
    ? `Please provide: ${missing.map(getFieldLabel).join(", ")}.`
    : "";
}

function getInitialFieldValue(proposal, field, clarifications) {
  if (clarifications[proposal.id]?.[field] !== undefined) {
    return clarifications[proposal.id][field];
  }

  if (field === "value") {
    return proposal.proposedValue ?? "";
  }

  if (
    proposal.proposedValue &&
    typeof proposal.proposedValue === "object" &&
    !Array.isArray(proposal.proposedValue)
  ) {
    const value = proposal.proposedValue[field];

    if (Array.isArray(value)) return value.join(", ");

    if (value && typeof value === "object") {
      return JSON.stringify(value, null, 2);
    }

    return value ?? "";
  }

  return "";
}

export default function ProfileReviewPanel({
  proposals = [],
  onApprove,
  onReject,
  onApproveAll,
  onClarifyAndApprove,
  onEdit,
  onRefresh,
  reviewing = false,
}) {
  const [exiting, setExiting] = useState([]);
  const [clarifications, setClarifications] = useState({});
  const [cardErrors, setCardErrors] = useState({});
  const [editingAll, setEditingAll] = useState({});

  const safeProposals = Array.isArray(proposals) ? proposals : [];

  const pending = safeProposals.filter(
    (item) => item.status === "PENDING"
  );

  const eligible = pending.filter(
    (item) =>
      ["ADD", "UPDATE", "DELETE"].includes(item.action) &&
      !getApprovalIssue(item)
  );

  const approvedCount = safeProposals.filter(
    (item) => item.status === "APPROVED"
  ).length;

  const rejectedCount = safeProposals.filter(
    (item) => item.status === "REJECTED"
  ).length;

  function animateDecision(proposal, callback) {
    if (exiting.includes(proposal.id)) return;

    setExiting((current) => [...current, proposal.id]);

    window.setTimeout(() => {
      callback?.(proposal.id);

      setExiting((current) =>
        current.filter((id) => id !== proposal.id)
      );
    }, 360);
  }

  function updateClarification(id, field, value) {
    setClarifications((current) => ({
      ...current,
      [id]: {
        ...(current[id] || {}),
        [field]: value,
      },
    }));

    setCardErrors((current) => ({
      ...current,
      [id]: "",
    }));
  }

  function submitClarification(proposal) {
    const fields = getClarificationFields(proposal);
    const values = clarifications[proposal.id] || {};

    const originalValue =
      proposal.proposedValue &&
      typeof proposal.proposedValue === "object" &&
      !Array.isArray(proposal.proposedValue)
        ? proposal.proposedValue
        : {};

    // Merge AI/document extracted values with user corrections FIRST.
    const proposedValue =
      fields.length === 1 && fields[0] === "value"
        ? values.value !== undefined
          ? values.value
          : proposal.proposedValue ?? ""
        : {
            ...originalValue,
            ...values,
          };

    // Validate the merged values, not only newly typed values.
    const section = getSectionKey(proposal);

    const requiredFields =
      REQUIRED_FIELDS[section] ||
      (fields.includes("value") ? ["value"] : []);

    const missing = requiredFields.filter((field) => {
      const value =
        field === "value"
          ? proposedValue
          : proposedValue?.[field];

      return !String(value ?? "").trim();
    });

    if (missing.length) {
      setCardErrors((current) => ({
        ...current,
        [proposal.id]: `Please complete: ${missing
          .map(getFieldLabel)
          .join(", ")}`,
      }));

      return;
    }

    let success = false;

    try {
      success =
        onClarifyAndApprove?.(proposal.id, proposedValue) === true;
    } catch (error) {
      console.error("Profile clarification approval failed:", error);
    }

    if (success) {
      animateDecision(proposal, () => onRefresh?.());
    }
  }

  function renderFullEditor(proposal, fields) {
    return (
      <div className="cs-review-clarification-form">
        <div className="cs-review-clarification-heading">
          <strong>Edit all section fields</strong>
          <span>
            Review the existing information and correct or complete
            any fields before approving.
          </span>
        </div>

        <div className="cs-review-clarification-grid">
          {fields.map((field) => {
            const value = getInitialFieldValue(
              proposal,
              field,
              clarifications
            );

            const isLongText = LONG_TEXT_FIELDS.includes(field);

            return (
              <label key={field}>
                <span>{getFieldLabel(field)}</span>

                {isLongText ? (
                  <textarea
                    rows={4}
                    value={value}
                    onChange={(event) =>
                      updateClarification(
                        proposal.id,
                        field,
                        event.target.value
                      )
                    }
                    placeholder={`Enter ${getFieldLabel(field)}`}
                  />
                ) : (
                  <input
                    type="text"
                    value={value}
                    onChange={(event) =>
                      updateClarification(
                        proposal.id,
                        field,
                        event.target.value
                      )
                    }
                    placeholder={`Enter ${getFieldLabel(field)}`}
                  />
                )}
              </label>
            );
          })}
        </div>

        {cardErrors[proposal.id] && (
          <p className="cs-review-card-error">
            {cardErrors[proposal.id]}
          </p>
        )}

        <div className="cs-review-actions">
          <button
            type="button"
            className="cs-review-approve"
            onClick={() => submitClarification(proposal)}
            disabled={reviewing || !onClarifyAndApprove}
          >
            <Check size={16} />
            Instant Approve
          </button>

          <button
            type="button"
            className="cs-review-edit"
            onClick={() =>
              setEditingAll((current) => ({
                ...current,
                [proposal.id]: false,
              }))
            }
          >
            Cancel editing
          </button>
        </div>
      </div>
    );
  }

  if (!pending.length) return null;

  return (
    <section className="cs-review-panel">
      <div className="cs-review-header">
        <div>
          <h2>Review Your Profile Suggestions</h2>
          <p>
            Review the extracted information. Only approved information
            is added to your master profile.
          </p>
        </div>

        <div className="cs-review-total">
          {pending.length} Pending
        </div>
      </div>

      <div className="cs-review-summary">
        <div className="cs-review-stat">
          <strong>{safeProposals.length}</strong>
          <span>Total</span>
        </div>

        <div className="cs-review-stat approved">
          <strong>{approvedCount}</strong>
          <span>Approved</span>
        </div>

        <div className="cs-review-stat pending">
          <strong>{pending.length}</strong>
          <span>Pending</span>
        </div>

        <div className="cs-review-stat rejected">
          <strong>{rejectedCount}</strong>
          <span>Rejected</span>
        </div>
      </div>

      {eligible.length > 1 && (
        <div className="cs-review-bulk-action">
          <div>
            <strong>Approve eligible suggestions</strong>
            <p>This approves {eligible.length} complete suggestions.</p>
          </div>

          <button
            type="button"
            className="cs-review-approve-all"
            onClick={onApproveAll}
            disabled={reviewing || !onApproveAll}
          >
            <Check size={16} />
            {reviewing ? "Processing..." : "Approve All"}
          </button>
        </div>
      )}

      <div className="cs-review-list">
        {pending.map((proposal) => {
          const issue = getApprovalIssue(proposal);

          const displayAction = issue
            ? "NEEDS_CLARIFICATION"
            : proposal.action;

          const config =
            ACTION_CONFIG[displayAction] ||
            ACTION_CONFIG.NEEDS_CLARIFICATION;

          const Icon = config.icon;

          const needsClarification =
            displayAction === "NEEDS_CLARIFICATION";

          const fields = getClarificationFields(proposal);

          const isExiting = exiting.includes(proposal.id);

          const showEditor =
            needsClarification || editingAll[proposal.id] === true;

          return (
            <article
              key={proposal.id}
              className={`cs-review-card pending ${
                isExiting ? "cs-review-card-exiting" : ""
              }`}
            >
              <div className="cs-review-card-header">
                <div className="cs-review-card-title">
                  <span
                    className={`cs-review-action-icon ${config.className}`}
                  >
                    <Icon size={17} />
                  </span>

                  <div>
                    <h3>
                      {proposal.fieldLabel ||
                        proposal.field ||
                        proposal.section ||
                        "Profile information"}
                    </h3>

                    <span className="cs-review-section">
                      {proposal.section || proposal.category || "Profile"}
                    </span>
                  </div>
                </div>

                <span className="cs-review-status pending">
                  Pending
                </span>
              </div>

              <div className="cs-review-action-label">
                {config.label}
              </div>

              <div className="cs-review-value proposed">
                <span>
                  {proposal.action === "UPDATE"
                    ? "Proposed information"
                    : "Extracted information"}
                </span>

                <p>
                  {formatValue(
                    proposal.proposedValue ?? proposal.oldValue
                  )}
                </p>
              </div>

              {proposal.explanation && (
                <div className="cs-review-explanation">
                  <AlertCircle size={15} />
                  <p>{proposal.explanation}</p>
                </div>
              )}

              {proposal.question && (
                <div className="cs-review-question">
                  <strong>Clarification required:</strong>
                  <p>{proposal.question}</p>
                </div>
              )}

              {showEditor ? (
                renderFullEditor(proposal, fields)
              ) : (
                <div className="cs-review-actions">
                  <button
                    type="button"
                    className="cs-review-edit"
                    onClick={() => onEdit?.(proposal)}
                  >
                    <Edit3 size={15} />
                    Edit manually
                  </button>

                  {["ADD", "UPDATE"].includes(displayAction) && (
                    <button
                      type="button"
                      className="cs-review-edit"
                      onClick={() =>
                        setEditingAll((current) => ({
                          ...current,
                          [proposal.id]: true,
                        }))
                      }
                    >
                      <Pencil size={15} />
                      Edit All Fields
                    </button>
                  )}

                  {["ADD", "UPDATE", "DELETE"].includes(
                    displayAction
                  ) && (
                    <button
                      type="button"
                      className="cs-review-approve"
                      onClick={() =>
                        animateDecision(proposal, onApprove)
                      }
                      disabled={reviewing || !onApprove}
                    >
                      <Check size={16} />
                      Approve
                    </button>
                  )}

                  <button
                    type="button"
                    className="cs-review-reject"
                    onClick={() =>
                      animateDecision(proposal, onReject)
                    }
                    disabled={reviewing || !onReject}
                  >
                    <X size={16} />
                    Reject
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
