
"use client";

import VoiceInput from "@/app/components/speech/VoiceInput";
import { useEffect, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Save,
  X,
  Award,
  BriefcaseBusiness,
  FileText,
  Globe,
  Languages,
  Users,
  Link as LinkIcon,
  FolderOpen,
} from "lucide-react";
import { scrollAndFocusTarget } from "@/lib/scrollToField";

// ======================================================
// SHARED HELPERS
// ======================================================

function createId() {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }

  return `record-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 9)}`;
}

function createEmptyRecord(fields) {
  return fields.reduce((record, field) => {
    record[field.name] =
      field.type === "checkbox" ? false : "";
    return record;
  }, {});
}

function ProfileField({ field, value, onChange }) {
  const commonProps = {
    id: field.name,
    name: field.name,
    value: value ?? "",
    onChange: (event) => onChange(field.name, event.target.value),
    required: Boolean(field.required),
    placeholder: field.placeholder || `Enter ${field.label.toLowerCase()}`,
  };

  return (
    <div
      className={`cs-extra-field ${
        field.fullWidth ? "cs-extra-field-full" : ""
      }`}
    >
      <label htmlFor={field.name}>
        {field.label}
        {field.required && <span className="cs-extra-required"> *</span>}
      </label>

      {field.type === "textarea" ? (
        <VoiceInput multiline ariaLabel={`Voice Input for ${field.label}`}>
          <textarea
            {...commonProps}
            rows={field.rows || 3}
          />
        </VoiceInput>
      ) : field.type === "select" ? (
        <select
          {...commonProps}
          value={value ?? ""}
        >
          <option value="">Select {field.label}</option>
          {(field.options || []).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : field.type === "checkbox" ? (
        <label className="cs-extra-checkbox">
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={(event) =>
              onChange(field.name, event.target.checked)
            }
          />
          <span>{field.checkboxLabel || field.label}</span>
        </label>
      ) : !field.type || field.type === "text" ? (
        <VoiceInput ariaLabel={`Voice Input for ${field.label}`}>
          <input
            {...commonProps}
            type={field.type || "text"}
            min={field.min}
            max={field.max}
          />
        </VoiceInput>
      ) : (
        <input
          {...commonProps}
          type={field.type || "text"}
          min={field.min}
          max={field.max}
        />
      )}

      {field.help && (
        <small className="cs-extra-help">{field.help}</small>
      )}
    </div>
  );
}

// ======================================================
// SHARED REPEATABLE SECTION FORM
// ======================================================

function ProfileRecordsForm({
  formData = {},
  onChange,
  section,
  title,
  description,
  fields,
  icon: Icon = FileText,
  addLabel = "Add Record",
}) {
  const records = Array.isArray(formData[section])
    ? formData[section]
    : [];

  const [draft, setDraft] = useState(() =>
    createEmptyRecord(fields)
  );
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [prevSection, setPrevSection] = useState(section);

  if (prevSection !== section) {
    setPrevSection(section);
    setDraft(createEmptyRecord(fields));
    setEditingId(null);
    setError("");
  }

  function updateDraft(name, value) {
    setDraft((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function resetForm() {
    setDraft(createEmptyRecord(fields));
    setEditingId(null);
    setError("");
  }

  function handleSubmit(event) {
    event.preventDefault();
    setError("");

    const requiredFields = fields.filter((field) => field.required);

    const missingField = requiredFields.find((field) => {
      const value = draft[field.name];

      return (
        value === undefined ||
        value === null ||
        String(value).trim() === ""
      );
    });

    if (missingField) {
      setError(`${missingField.label} is required.`);
      return;
    }

    let updatedRecords;

    if (editingId) {
      updatedRecords = records.map((record) =>
        record.id === editingId
          ? { ...record, ...draft, id: editingId }
          : record
      );
    } else {
      updatedRecords = [
        ...records,
        {
          ...draft,
          id: createId(),
        },
      ];
    }

    onChange({
      ...formData,
      [section]: updatedRecords,
    });

    resetForm();
  }

  function handleEdit(record) {
    setDraft(
      fields.reduce((result, field) => {
        result[field.name] =
          record[field.name] ??
          (field.type === "checkbox" ? false : "");
        return result;
      }, {})
    );

    setEditingId(record.id);
    setError("");
    scrollAndFocusTarget(".cs-extra-form", { block: "start", highlight: true });
  }

  function handleDelete(recordId) {
    const confirmed = window.confirm(
      "Are you sure you want to remove this record? It will be removed when you save this profile section."
    );

    if (!confirmed) return;

    onChange({
      ...formData,
      [section]: records.filter(
        (record) => record.id !== recordId
      ),
    });

    if (editingId === recordId) {
      resetForm();
    }
  }

  function getRecordTitle(record) {
    const preferredField = fields.find(
      (field) =>
        field.primary &&
        record[field.name]
    );

    if (preferredField) {
      return record[preferredField.name];
    }

    const firstValue = fields
      .map((field) => record[field.name])
      .find((value) => value && String(value).trim());

    return firstValue || "Untitled record";
  }

  function getRecordSubtitle(record) {
    return fields
      .filter(
        (field) =>
          !field.primary &&
          record[field.name] &&
          field.type !== "textarea" &&
          field.type !== "checkbox"
      )
      .slice(0, 2)
      .map((field) => record[field.name])
      .join(" • ");
  }

  return (
    <div className="cs-extra-section">
      <div className="cs-extra-intro">
        <div className="cs-extra-icon">
          <Icon size={21} />
        </div>

        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
      </div>

      <form
        className="cs-extra-form"
        onSubmit={handleSubmit}
      >
        <div className="cs-extra-form-heading">
          <h3>
            {editingId ? "Edit Record" : `Add ${title}`}
          </h3>

          {editingId && (
            <button
              type="button"
              className="cs-extra-cancel"
              onClick={resetForm}
            >
              <X size={15} />
              Cancel editing
            </button>
          )}
        </div>

        <div className="cs-extra-fields-grid">
          {fields.map((field) => (
            <ProfileField
              key={field.name}
              field={field}
              value={draft[field.name]}
              onChange={updateDraft}
            />
          ))}
        </div>

        {error && (
          <p className="cs-extra-error" role="alert">
            {error}
          </p>
        )}

        <div className="cs-extra-form-actions">
          <button type="submit" className="cs-extra-primary">
            {editingId ? <Save size={16} /> : <Plus size={16} />}
            {editingId ? "Update Record" : addLabel}
          </button>

          {editingId && (
            <button
              type="button"
              className="cs-extra-secondary"
              onClick={resetForm}
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="cs-extra-records">
        <div className="cs-extra-records-heading">
          <h3>Saved {title}</h3>
          <span>{records.length} record(s)</span>
        </div>

        {records.length === 0 ? (
          <div className="cs-extra-empty">
            <FolderOpen size={27} />
            <p>No records added yet.</p>
            <span>
              Add your first record using the form above.
            </span>
          </div>
        ) : (
          <div className="cs-extra-record-list">
            {records.map((record, index) => (
              <article
                className="cs-extra-record"
                key={record.id || index}
              >
                <div className="cs-extra-record-content">
                  <h4>{getRecordTitle(record)}</h4>

                  {getRecordSubtitle(record) && (
                    <p>{getRecordSubtitle(record)}</p>
                  )}

                  {fields
                    .filter(
                      (field) =>
                        field.type === "textarea" &&
                        record[field.name]
                    )
                    .slice(0, 1)
                    .map((field) => (
                      <p
                        className="cs-extra-record-description"
                        key={field.name}
                      >
                        {record[field.name]}
                      </p>
                    ))}
                </div>

                <div className="cs-extra-record-actions">
                  <button
                    type="button"
                    title="Edit record"
                    onClick={() => handleEdit(record)}
                  >
                    <Pencil size={16} />
                  </button>

                  <button
                    type="button"
                    title="Delete record"
                    onClick={() => handleDelete(record.id)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ======================================================
// 1. ACHIEVEMENTS & AWARDS
// ======================================================

const achievementFields = [
  {
    name: "title",
    label: "Achievement / Award Title",
    required: true,
    primary: true,
  },
  {
    name: "issuingOrganization",
    label: "Issuing Organization",
    required: true,
  },
  {
    name: "achievementType",
    label: "Achievement Type",
    type: "select",
    options: [
      { value: "Award", label: "Award" },
      { value: "Recognition", label: "Recognition" },
      { value: "Competition", label: "Competition" },
      { value: "Scholarship", label: "Scholarship" },
      { value: "Academic", label: "Academic Achievement" },
      { value: "Professional", label: "Professional Achievement" },
      { value: "Other", label: "Other" },
    ],
  },
  {
    name: "dateReceived",
    label: "Date Received",
    type: "date",
  },
  {
    name: "recognitionLevel",
    label: "Recognition Level",
    type: "select",
    options: [
      { value: "International", label: "International" },
      { value: "National", label: "National" },
      { value: "State", label: "State / Provincial" },
      { value: "Regional", label: "Regional" },
      { value: "Organization", label: "Organization" },
      { value: "Academic", label: "Academic Institution" },
    ],
  },
  {
    name: "associatedProject",
    label: "Associated Project / Role",
  },
  {
    name: "description",
    label: "Description",
    type: "textarea",
    fullWidth: true,
  },
  {
    name: "supportingUrl",
    label: "Certificate / Supporting Link",
    type: "url",
    fullWidth: true,
  },
];

export function AchievementsForm(props) {
  return (
    <ProfileRecordsForm
      {...props}
      section="achievements"
      title="Achievements & Awards"
      description="Record awards, recognitions, scholarships and accomplishments you have actually received."
      fields={achievementFields}
      icon={Award}
      addLabel="Add Achievement"
    />
  );
}

// ======================================================
// 2. MEASURABLE PROFESSIONAL ACHIEVEMENTS
// ======================================================

const measurableFields = [
  {
    name: "achievementTitle",
    label: "Achievement Title",
    required: true,
    primary: true,
  },
  {
    name: "organization",
    label: "Organization",
  },
  {
    name: "role",
    label: "Your Role",
  },
  {
    name: "metric",
    label: "Metric Measured",
    placeholder: "Example: Revenue, time, quality, team size",
  },
  {
    name: "beforeValue",
    label: "Before Value",
  },
  {
    name: "afterValue",
    label: "After Value",
  },
  {
    name: "impact",
    label: "Impact / Result",
    type: "textarea",
    fullWidth: true,
    required: true,
  },
  {
    name: "startDate",
    label: "Start Date",
    type: "date",
  },
  {
    name: "endDate",
    label: "End Date",
    type: "date",
  },
  {
    name: "evidenceUrl",
    label: "Evidence Link",
    type: "url",
    fullWidth: true,
  },
];

export function MeasurableAchievementsForm(props) {
  return (
    <ProfileRecordsForm
      {...props}
      section="measurableAchievements"
      title="Measurable Achievements"
      description="Describe real results using numbers, percentages, time saved, revenue, quality improvements or other evidence."
      fields={measurableFields}
      icon={Award}
      addLabel="Add Measurable Achievement"
    />
  );
}

// ======================================================
// 3. PUBLICATIONS & RESEARCH
// ======================================================

const publicationFields = [
  {
    name: "title",
    label: "Publication / Research Title",
    required: true,
    primary: true,
  },
  {
    name: "publicationType",
    label: "Type",
    type: "select",
    options: [
      { value: "Journal Article", label: "Journal Article" },
      { value: "Conference Paper", label: "Conference Paper" },
      { value: "Research Paper", label: "Research Paper" },
      { value: "Book", label: "Book" },
      { value: "Book Chapter", label: "Book Chapter" },
      { value: "Technical Article", label: "Technical Article" },
      { value: "Thesis", label: "Thesis / Dissertation" },
      { value: "Other", label: "Other" },
    ],
  },
  {
    name: "publisher",
    label: "Publisher / Journal / Institution",
  },
  {
    name: "publicationDate",
    label: "Publication Date",
    type: "date",
  },
  {
    name: "authors",
    label: "Authors / Contributors",
  },
  {
    name: "doi",
    label: "DOI / Reference Number",
  },
  {
    name: "url",
    label: "Publication Link",
    type: "url",
    fullWidth: true,
  },
  {
    name: "description",
    label: "Abstract / Description",
    type: "textarea",
    fullWidth: true,
  },
];

export function PublicationsResearchForm(props) {
  return (
    <ProfileRecordsForm
      {...props}
      section="publicationsResearch"
      title="Publications & Research"
      description="Add your published work, research papers, academic contributions and technical publications."
      fields={publicationFields}
      icon={FileText}
      addLabel="Add Publication"
    />
  );
}

// ======================================================
// 4. VOLUNTEER EXPERIENCE
// ======================================================

const volunteerFields = [
  {
    name: "role",
    label: "Volunteer Role",
    required: true,
    primary: true,
  },
  {
    name: "organization",
    label: "Organization",
    required: true,
  },
  {
    name: "cause",
    label: "Cause / Activity Area",
  },
  {
    name: "location",
    label: "Location",
  },
  {
    name: "startDate",
    label: "Start Date",
    type: "date",
  },
  {
    name: "endDate",
    label: "End Date",
    type: "date",
  },
  {
    name: "isCurrent",
    label: "Currently volunteering",
    type: "checkbox",
    fullWidth: true,
  },
  {
    name: "hoursContributed",
    label: "Hours Contributed",
    type: "number",
    min: 0,
  },
  {
    name: "responsibilities",
    label: "Responsibilities",
    type: "textarea",
    fullWidth: true,
  },
  {
    name: "impact",
    label: "Contribution / Impact",
    type: "textarea",
    fullWidth: true,
  },
];

export function VolunteerExperienceForm(props) {
  return (
    <ProfileRecordsForm
      {...props}
      section="volunteerExperience"
      title="Volunteer Experience"
      description="Include community service, non-profit work, volunteering and other unpaid contributions."
      fields={volunteerFields}
      icon={Users}
      addLabel="Add Volunteer Experience"
    />
  );
}

// ======================================================
// 5. LANGUAGES
// ======================================================

const languageFields = [
  {
    name: "language",
    label: "Language",
    required: true,
    primary: true,
  },
  {
    name: "speaking",
    label: "Speaking Level",
    type: "select",
    options: [
      { value: "Native", label: "Native" },
      { value: "Fluent", label: "Fluent" },
      { value: "Advanced", label: "Advanced" },
      { value: "Intermediate", label: "Intermediate" },
      { value: "Basic", label: "Basic" },
    ],
  },
  {
    name: "reading",
    label: "Reading Level",
    type: "select",
    options: [
      { value: "Native", label: "Native" },
      { value: "Fluent", label: "Fluent" },
      { value: "Advanced", label: "Advanced" },
      { value: "Intermediate", label: "Intermediate" },
      { value: "Basic", label: "Basic" },
    ],
  },
  {
    name: "writing",
    label: "Writing Level",
    type: "select",
    options: [
      { value: "Native", label: "Native" },
      { value: "Fluent", label: "Fluent" },
      { value: "Advanced", label: "Advanced" },
      { value: "Intermediate", label: "Intermediate" },
      { value: "Basic", label: "Basic" },
    ],
  },
  {
    name: "overallProficiency",
    label: "Overall Proficiency",
    type: "select",
    options: [
      { value: "Native", label: "Native" },
      { value: "Fluent", label: "Fluent" },
      { value: "Advanced", label: "Advanced" },
      { value: "Intermediate", label: "Intermediate" },
      { value: "Basic", label: "Basic" },
    ],
  },
  {
    name: "testName",
    label: "Language Test (if applicable)",
  },
  {
    name: "testScore",
    label: "Test Score",
  },
];

export function LanguagesForm(props) {
  return (
    <ProfileRecordsForm
      {...props}
      section="languages"
      title="Languages"
      description="Add the languages you speak, read or write. Only select proficiency levels that accurately reflect your ability."
      fields={languageFields}
      icon={Languages}
      addLabel="Add Language"
    />
  );
}

// ======================================================
// 6. PROFESSIONAL MEMBERSHIPS
// ======================================================

const membershipFields = [
  {
    name: "organization",
    label: "Professional Organization",
    required: true,
    primary: true,
  },
  {
    name: "membershipType",
    label: "Membership Type",
    type: "select",
    options: [
      { value: "Member", label: "Member" },
      { value: "Associate", label: "Associate" },
      { value: "Student", label: "Student" },
      { value: "Fellow", label: "Fellow" },
      { value: "Certified Member", label: "Certified Member" },
      { value: "Other", label: "Other" },
    ],
  },
  {
    name: "membershipId",
    label: "Membership ID",
  },
  {
    name: "startDate",
    label: "Start Date",
    type: "date",
  },
  {
    name: "endDate",
    label: "End Date",
    type: "date",
  },
  {
    name: "isCurrent",
    label: "Current Membership",
    type: "checkbox",
    fullWidth: true,
  },
  {
    name: "website",
    label: "Organization Website",
    type: "url",
    fullWidth: true,
  },
  {
    name: "description",
    label: "Additional Details",
    type: "textarea",
    fullWidth: true,
  },
];

export function ProfessionalMembershipsForm(props) {
  return (
    <ProfileRecordsForm
      {...props}
      section="professionalMemberships"
      title="Professional Memberships"
      description="Add memberships in professional bodies, associations, institutes and industry groups."
      fields={membershipFields}
      icon={Users}
      addLabel="Add Membership"
    />
  );
}

// ======================================================
// 7. CAREER PREFERENCES — OBJECT SECTION
// ======================================================

const careerPreferenceFields = [
  {
    name: "targetJobTitles",
    label: "Target Job Titles",
    type: "textarea",
    fullWidth: true,
    placeholder: "Separate multiple roles with commas",
  },
  {
    name: "preferredIndustries",
    label: "Preferred Industries",
    type: "textarea",
    fullWidth: true,
    placeholder: "Example: IT, Finance, Healthcare",
  },
  {
    name: "preferredLocations",
    label: "Preferred Locations",
    type: "textarea",
    fullWidth: true,
    placeholder: "Cities, states or countries",
  },
  {
    name: "employmentTypes",
    label: "Employment Types",
    type: "textarea",
    fullWidth: true,
    placeholder: "Full-time, Part-time, Contract, Freelance",
  },
  {
    name: "workMode",
    label: "Preferred Work Mode",
    type: "select",
    options: [
      { value: "On-site", label: "On-site" },
      { value: "Remote", label: "Remote" },
      { value: "Hybrid", label: "Hybrid" },
      { value: "Flexible", label: "Flexible" },
    ],
  },
  {
    name: "careerLevel",
    label: "Career Level",
    type: "select",
    options: [
      { value: "Entry Level", label: "Entry Level" },
      { value: "Junior", label: "Junior" },
      { value: "Mid Level", label: "Mid Level" },
      { value: "Senior", label: "Senior" },
      { value: "Lead", label: "Lead" },
      { value: "Manager", label: "Manager" },
      { value: "Director", label: "Director" },
      { value: "Executive", label: "Executive" },
    ],
  },
  {
    name: "salaryExpectation",
    label: "Expected Salary",
  },
  {
    name: "salaryCurrency",
    label: "Salary Currency",
    placeholder: "Example: INR, CAD, USD",
  },
  {
    name: "noticePeriod",
    label: "Notice Period",
  },
  {
    name: "availability",
    label: "Available From",
    type: "date",
  },
  {
    name: "willingToRelocate",
    label: "Willing to Relocate",
    type: "checkbox",
    fullWidth: true,
  },
  {
    name: "additionalPreferences",
    label: "Other Career Preferences",
    type: "textarea",
    fullWidth: true,
  },
];

export function CareerPreferencesForm({
  formData = {},
  onChange,
  remainingOnly = false,
  baselineValues = null,
}) {
  const values = formData.careerPreferences || {};
  const savedBaseline = baselineValues || {};

  const visibleFields = remainingOnly
    ? careerPreferenceFields.filter((field) => {
        const saved = savedBaseline[field.name];
        if (typeof saved === "boolean") return !saved;
        return !String(saved ?? "").trim();
      })
    : careerPreferenceFields;

  function updateField(name, value) {
    onChange({
      ...formData,
      careerPreferences: {
        ...values,
        [name]: value,
      },
    });
  }

  return (
    <div className="cs-extra-section">
      <div className="cs-extra-intro">
        <div className="cs-extra-icon">
          <BriefcaseBusiness size={21} />
        </div>

        <div>
          <h2>Career Preferences</h2>
          <p>
            {remainingOnly
              ? "Only unfilled career preference fields are shown below. Previously saved preferences remain intact."
              : "Tell us what kind of opportunities you are looking for. These preferences can help with future job matching."}
          </p>
        </div>
      </div>

      <div className="cs-extra-form">
        {visibleFields.length === 0 ? (
          <p className="cs-form-note">
            All career preference fields are already filled in your Master Profile.
          </p>
        ) : (
          <div className="cs-extra-fields-grid">
            {visibleFields.map((field) => (
              <ProfileField
                key={field.name}
                field={field}
                value={values[field.name] ?? ""}
                onChange={updateField}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ======================================================
// 8. PORTFOLIO & ONLINE PRESENCE
// ======================================================

const portfolioFields = [
  {
    name: "platform",
    label: "Platform",
    type: "select",
    required: true,
    primary: true,
    options: [
      { value: "Personal Website", label: "Personal Website" },
      { value: "Portfolio", label: "Portfolio" },
      { value: "LinkedIn", label: "LinkedIn" },
      { value: "GitHub", label: "GitHub" },
      { value: "GitLab", label: "GitLab" },
      { value: "Behance", label: "Behance" },
      { value: "Dribbble", label: "Dribbble" },
      { value: "Medium", label: "Medium" },
      { value: "Other", label: "Other" },
    ],
  },
  {
    name: "customPlatform",
    label: "Custom Platform Name",
  },
  {
    name: "url",
    label: "Profile / Website URL",
    type: "url",
    required: true,
    fullWidth: true,
  },
  {
    name: "description",
    label: "Description",
    type: "textarea",
    fullWidth: true,
  },
];

export function PortfolioLinksForm(props) {
  return (
    <ProfileRecordsForm
      {...props}
      section="portfolioLinks"
      title="Portfolio & Online Presence"
      description="Add links to your professional website, portfolio, code repositories and other public professional profiles."
      fields={portfolioFields}
      icon={Globe}
      addLabel="Add Link"
    />
  );
}

// ======================================================
// 9. ADDITIONAL PROFESSIONAL INFORMATION
// ======================================================

const additionalFields = [
  {
    name: "title",
    label: "Information Title",
    required: true,
    primary: true,
  },
  {
    name: "category",
    label: "Category",
    type: "select",
    options: [
      { value: "Work Authorization", label: "Work Authorization" },
      { value: "Availability", label: "Availability" },
      { value: "Travel", label: "Travel" },
      { value: "Industry Knowledge", label: "Industry Knowledge" },
      { value: "Professional Interests", label: "Professional Interests" },
      { value: "Other", label: "Other" },
    ],
  },
  {
    name: "details",
    label: "Details",
    type: "textarea",
    required: true,
    fullWidth: true,
  },
  {
    name: "relevantForResume",
    label: "Relevant for Resume",
    type: "checkbox",
    fullWidth: true,
  },
];

export function AdditionalInformationForm(props) {
  return (
    <ProfileRecordsForm
      {...props}
      section="additionalInformation"
      title="Additional Professional Information"
      description="Add other relevant professional details that do not fit into the previous sections."
      fields={additionalFields}
      icon={FileText}
      addLabel="Add Information"
    />
  );
}

// ======================================================
// 10. REFERENCES
// ======================================================

const referenceFields = [
  {
    name: "fullName",
    label: "Reference Full Name",
    required: true,
    primary: true,
  },
  {
    name: "jobTitle",
    label: "Job Title",
  },
  {
    name: "organization",
    label: "Organization",
  },
  {
    name: "relationship",
    label: "Professional Relationship",
    type: "select",
    options: [
      { value: "Manager", label: "Manager" },
      { value: "Supervisor", label: "Supervisor" },
      { value: "Colleague", label: "Colleague" },
      { value: "Professor", label: "Professor" },
      { value: "Client", label: "Client" },
      { value: "Mentor", label: "Mentor" },
      { value: "Other", label: "Other" },
    ],
  },
  {
    name: "email",
    label: "Email Address",
    type: "email",
  },
  {
    name: "phone",
    label: "Phone Number",
  },
  {
    name: "permission",
    label: "Permission to Contact",
    type: "select",
    options: [
      { value: "Granted", label: "Permission Granted" },
      { value: "Not Yet Asked", label: "Not Yet Asked" },
      { value: "Not Granted", label: "Permission Not Granted" },
    ],
  },
  {
    name: "notes",
    label: "Additional Notes",
    type: "textarea",
    fullWidth: true,
  },
];

export function ReferencesForm(props) {
  return (
    <ProfileRecordsForm
      {...props}
      section="references"
      title="Professional References"
      description="Add people who may provide professional references. Obtain their permission before sharing their contact details with employers."
      fields={referenceFields}
      icon={Users}
      addLabel="Add Reference"
    />
  );
}

// ======================================================
// 11. CUSTOM RESUME SECTIONS
// ======================================================

const customSectionFields = [
  {
    name: "sectionTitle",
    label: "Custom Section Title",
    required: true,
    primary: true,
  },
  {
    name: "sectionType",
    label: "Section Type",
    type: "select",
    options: [
      { value: "Professional", label: "Professional" },
      { value: "Academic", label: "Academic" },
      { value: "Creative", label: "Creative" },
      { value: "Other", label: "Other" },
    ],
  },
  {
    name: "content",
    label: "Section Content",
    type: "textarea",
    required: true,
    fullWidth: true,
  },
  {
    name: "displayOrder",
    label: "Display Order",
    type: "number",
    min: 1,
  },
  {
    name: "includeInResume",
    label: "Include in Resume by Default",
    type: "checkbox",
    fullWidth: true,
  },
];

export function CustomResumeSectionsForm(props) {
  return (
    <ProfileRecordsForm
      {...props}
      section="customResumeSections"
      title="Custom Resume Sections"
      description="Create additional resume sections for information that does not fit into standard categories."
      fields={customSectionFields}
      icon={FileText}
      addLabel="Add Custom Section"
    />
  );
}

// ======================================================
// 12. SUPPORTING DOCUMENTS
// ======================================================

const supportingDocumentFields = [
  {
    name: "documentTitle",
    label: "Document Title",
    required: true,
    primary: true,
  },
  {
    name: "documentType",
    label: "Document Type",
    type: "select",
    options: [
      { value: "Resume", label: "Resume" },
      { value: "Certificate", label: "Certificate" },
      { value: "License", label: "License" },
      { value: "Degree", label: "Degree / Transcript" },
      { value: "Portfolio", label: "Portfolio" },
      { value: "Work Sample", label: "Work Sample" },
      { value: "Other", label: "Other" },
    ],
  },
  {
    name: "issuer",
    label: "Issuing Organization",
  },
  {
    name: "issueDate",
    label: "Issue Date",
    type: "date",
  },
  {
    name: "expiryDate",
    label: "Expiry Date",
    type: "date",
  },
  {
    name: "documentUrl",
    label: "Document URL",
    type: "url",
    fullWidth: true,
    help: "Enter a secure link to the document if one is available.",
  },
  {
    name: "description",
    label: "Notes",
    type: "textarea",
    fullWidth: true,
  },
];

export function SupportingDocumentsForm(props) {
  return (
    <ProfileRecordsForm
      {...props}
      section="supportingDocuments"
      title="Supporting Documents"
      description="Keep a record of certificates, degrees, licenses, work samples and other career documents. This form records document details and links; it does not upload files yet."
      fields={supportingDocumentFields}
      icon={FolderOpen}
      addLabel="Add Document"
    />
  );
}
