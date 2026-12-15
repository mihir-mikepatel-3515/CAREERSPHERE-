
"use client";

import { useEffect, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  RotateCcw,
  Save,
  X,
  BriefcaseBusiness,
  Factory,
} from "lucide-react";
import {
  getDeletedProfileRecords,
  restoreDeletedProfileRecord,
} from "@/lib/profileManager";

const INDUSTRIES = [
  "IT",
  "Hospitality",
  "Healthcare",
  "Finance",
  "Education",
  "Sales",
  "Marketing",
  "Construction",
  "Manufacturing",
  "Other / Custom",
];

const INDUSTRY_FIELDS = {
  IT: ["Programming Languages", "Frameworks", "Databases", "Cloud Platforms", "Development Tools"],
  Hospitality: ["Hotel / Restaurant Operations", "Food & Beverage", "Customer Service", "POS Systems", "Inventory Management"],
  Healthcare: ["Clinical / Medical Systems", "Patient Care", "Healthcare Operations", "Compliance"],
  Finance: ["Accounting", "Financial Analysis", "Banking Systems", "Risk Management", "Compliance"],
  Education: ["Teaching", "Curriculum Development", "Student Management", "Learning Platforms"],
  Sales: ["Lead Generation", "CRM", "Negotiation", "Sales Targets", "Account Management"],
  Marketing: ["SEO", "Social Media", "Campaign Management", "Analytics", "Content Strategy"],
  Construction: ["Project Planning", "Site Management", "Safety", "Estimation", "Quality Control"],
  Manufacturing: ["Production", "Quality Assurance", "Supply Chain", "Maintenance", "Process Improvement"],
  "Other / Custom": ["Industry-Specific Skills", "Tools", "Processes"],
};

const EMPTY_RECORD = {
  industry: "IT",
  customIndustry: "",
  jobTitle: "",
  organization: "",
  employmentType: "Full-time",
  location: "",
  country: "",
  startDate: "",
  endDate: "",
  isCurrent: false,
  industrySkills: "",
  toolsAndTechnologies: "",
  responsibilities: "",
  achievements: "",
  customFields: [],
  additionalNotes: "",
};

function createId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `industry-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function splitLines(value) {
  return (value || "")
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

export default function IndustryExperienceForm({
  formData = {},
  onChange,
}) {
  const records = formData.industryExperience || [];

  const [form, setForm] = useState(EMPTY_RECORD);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [deletedRecords, setDeletedRecords] = useState([]);

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) return;
      const deleted = getDeletedProfileRecords().filter(
        (entry) => entry.section === "industryExperience"
      );
      setDeletedRecords(deleted);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  function updateField(name, value) {
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  function startAdd() {
    setForm({ ...EMPTY_RECORD, customFields: [] });
    setEditingId(null);
    setError("");
    setShowForm(true);
  }

  function startEdit(record) {
    setForm({
      ...EMPTY_RECORD,
      ...record,
      customFields: Array.isArray(record.customFields)
        ? record.customFields
        : [],
    });
    setEditingId(record.id);
    setError("");
    setShowForm(true);
  }

  function cancelForm() {
    setShowForm(false);
    setEditingId(null);
    setForm({ ...EMPTY_RECORD, customFields: [] });
    setError("");
  }

  function addCustomField() {
    setForm((previous) => ({
      ...previous,
      customFields: [
        ...(previous.customFields || []),
        { id: createId(), label: "", value: "" },
      ],
    }));
  }

  function updateCustomField(id, key, value) {
    setForm((previous) => ({
      ...previous,
      customFields: previous.customFields.map((field) =>
        field.id === id ? { ...field, [key]: value } : field
      ),
    }));
  }

  function removeCustomField(id) {
    setForm((previous) => ({
      ...previous,
      customFields: previous.customFields.filter(
        (field) => field.id !== id
      ),
    }));
  }

  function saveRecord(event) {
    event.preventDefault();
    setError("");

    if (!form.jobTitle.trim()) {
      setError("Please enter your job title or role.");
      return;
    }

    if (!form.organization.trim()) {
      setError("Please enter the organization name.");
      return;
    }

    if (form.industry === "Other / Custom" && !form.customIndustry.trim()) {
      setError("Please enter your custom industry name.");
      return;
    }

    if (!form.isCurrent && form.startDate && form.endDate && form.endDate < form.startDate) {
      setError("End date cannot be earlier than start date.");
      return;
    }

    const record = {
      ...form,
      endDate: form.isCurrent ? "" : form.endDate,
      id: editingId || createId(),
      industrySkillsList: splitLines(form.industrySkills),
      toolsAndTechnologiesList: splitLines(form.toolsAndTechnologies),
      responsibilitiesList: splitLines(form.responsibilities),
      achievementsList: splitLines(form.achievements),
      customFields: (form.customFields || []).filter(
        (field) => field.label.trim() || field.value.trim()
      ),
      updatedAt: new Date().toISOString(),
    };

    const updatedRecords = editingId
      ? records.map((item) => (item.id === editingId ? record : item))
      : [...records, { ...record, createdAt: new Date().toISOString() }];

    onChange({
      ...formData,
      industryExperience: updatedRecords,
    });

    cancelForm();
  }

  function deleteRecord(id) {
    const confirmed = window.confirm(
      "Delete this industry experience record? You can restore it from Recently Deleted after saving."
    );

    if (!confirmed) return;

    onChange({
      ...formData,
      industryExperience: records.filter((item) => item.id !== id),
    });
  }

  function restoreRecord(entry) {
    const result = restoreDeletedProfileRecord(entry.id);

    if (!result?.success) {
      setError(result?.message || "Could not restore this record.");
      return;
    }

    const restoredRecord = entry.record;

    if (
      restoredRecord &&
      !records.some((item) => item.id === restoredRecord.id)
    ) {
      onChange({
        ...formData,
        industryExperience: [...records, restoredRecord],
      });
    }

    setDeletedRecords((previous) =>
      previous.filter((item) => item.id !== entry.id)
    );
  }

  const selectedIndustry =
    form.industry === "Other / Custom"
      ? form.customIndustry || "Custom Industry"
      : form.industry;

  return (
    <section className="cs-industry-form">
      <div className="cs-industry-intro">
        <div className="cs-industry-intro-icon">
          <Factory size={22} />
        </div>
        <div>
          <h3>Industry-Specific Experience</h3>
          <p>
            Record your experience, specialist skills, tools and achievements
            in each industry. Add a separate record for every relevant industry.
          </p>
        </div>
      </div>

      {!showForm && (
        <button
          type="button"
          className="cs-industry-add-button"
          onClick={startAdd}
        >
          <Plus size={17} />
          Add Industry Experience
        </button>
      )}

      {showForm && (
        <form className="cs-industry-record-form" onSubmit={saveRecord}>
          <div className="cs-industry-form-heading">
            <div>
              <h4>{editingId ? "Edit Industry Experience" : "Add Industry Experience"}</h4>
              <p>Fields marked with * are required.</p>
            </div>
            <button type="button" className="cs-industry-icon-button" onClick={cancelForm}>
              <X size={19} />
            </button>
          </div>

          <div className="cs-industry-grid">
            <label className="cs-industry-field">
              <span>Industry *</span>
              <select
                value={form.industry}
                onChange={(event) => updateField("industry", event.target.value)}
              >
                {INDUSTRIES.map((industry) => (
                  <option key={industry} value={industry}>{industry}</option>
                ))}
              </select>
            </label>

            {form.industry === "Other / Custom" && (
              <label className="cs-industry-field">
                <span>Custom Industry Name *</span>
                <input
                  value={form.customIndustry}
                  onChange={(event) => updateField("customIndustry", event.target.value)}
                  placeholder="e.g. Renewable Energy"
                />
              </label>
            )}

            <label className="cs-industry-field">
              <span>Job Title / Role *</span>
              <input
                value={form.jobTitle}
                onChange={(event) => updateField("jobTitle", event.target.value)}
                placeholder="e.g. Software Developer"
              />
            </label>

            <label className="cs-industry-field">
              <span>Organization / Company *</span>
              <input
                value={form.organization}
                onChange={(event) => updateField("organization", event.target.value)}
                placeholder="Company name"
              />
            </label>

            <label className="cs-industry-field">
              <span>Employment Type</span>
              <select
                value={form.employmentType}
                onChange={(event) => updateField("employmentType", event.target.value)}
              >
                {["Full-time", "Part-time", "Contract", "Freelance", "Self-employed", "Internship", "Other"].map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>

            <label className="cs-industry-field">
              <span>Location / City</span>
              <input
                value={form.location}
                onChange={(event) => updateField("location", event.target.value)}
                placeholder="City"
              />
            </label>

            <label className="cs-industry-field">
              <span>Country</span>
              <input
                value={form.country}
                onChange={(event) => updateField("country", event.target.value)}
                placeholder="Country"
              />
            </label>

            <label className="cs-industry-field">
              <span>Start Date</span>
              <input
                type="month"
                value={form.startDate}
                onChange={(event) => updateField("startDate", event.target.value)}
              />
            </label>

            <label className="cs-industry-field">
              <span>End Date</span>
              <input
                type="month"
                value={form.endDate}
                disabled={form.isCurrent}
                onChange={(event) => updateField("endDate", event.target.value)}
              />
            </label>

            <label className="cs-industry-current">
              <input
                type="checkbox"
                checked={form.isCurrent}
                onChange={(event) => {
                  const checked = event.target.checked;
                  setForm((current) => ({
                    ...current,
                    isCurrent: checked,
                    endDate: checked ? "" : current.endDate,
                  }));
                }}
              />
              I currently work in this role / industry
            </label>

            <label className="cs-industry-field cs-industry-full">
              <span>Industry-Specific Skills</span>
              <small>Suggested areas: {INDUSTRY_FIELDS[form.industry].join(", ")}</small>
              <textarea
                rows={3}
                value={form.industrySkills}
                onChange={(event) => updateField("industrySkills", event.target.value)}
                placeholder="Enter skills, one per line"
              />
            </label>

            <label className="cs-industry-field cs-industry-full">
              <span>Tools, Technologies, Systems</span>
              <textarea
                rows={3}
                value={form.toolsAndTechnologies}
                onChange={(event) => updateField("toolsAndTechnologies", event.target.value)}
                placeholder="Enter tools or systems, one per line"
              />
            </label>

            <label className="cs-industry-field cs-industry-full">
              <span>Responsibilities</span>
              <textarea
                rows={4}
                value={form.responsibilities}
                onChange={(event) => updateField("responsibilities", event.target.value)}
                placeholder="Describe your main responsibilities"
              />
            </label>

            <label className="cs-industry-field cs-industry-full">
              <span>Achievements / Results</span>
              <textarea
                rows={4}
                value={form.achievements}
                onChange={(event) => updateField("achievements", event.target.value)}
                placeholder="Add measurable results or important achievements"
              />
            </label>

            <div className="cs-industry-custom-fields cs-industry-full">
              <div className="cs-industry-custom-heading">
                <div>
                  <strong>Custom Fields</strong>
                  <small>Add information specific to your profession.</small>
                </div>
                <button type="button" onClick={addCustomField}>
                  <Plus size={15} /> Add Field
                </button>
              </div>

              {(form.customFields || []).map((field) => (
                <div className="cs-industry-custom-row" key={field.id}>
                  <input
                    value={field.label}
                    onChange={(event) => updateCustomField(field.id, "label", event.target.value)}
                    placeholder="Field name"
                  />
                  <input
                    value={field.value}
                    onChange={(event) => updateCustomField(field.id, "value", event.target.value)}
                    placeholder="Value"
                  />
                  <button type="button" onClick={() => removeCustomField(field.id)} aria-label="Remove custom field">
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>

            <label className="cs-industry-field cs-industry-full">
              <span>Additional Notes</span>
              <textarea
                rows={3}
                value={form.additionalNotes}
                onChange={(event) => updateField("additionalNotes", event.target.value)}
                placeholder="Any other relevant professional information"
              />
            </label>
          </div>

          {error && <p className="cs-industry-error">{error}</p>}

          <div className="cs-industry-form-actions">
            <button type="button" className="cs-industry-cancel" onClick={cancelForm}>
              Cancel
            </button>
            <button type="submit" className="cs-industry-save">
              <Save size={16} />
              {editingId ? "Update Record" : "Save Record"}
            </button>
          </div>
        </form>
      )}

      <div className="cs-industry-record-list">
        {records.length === 0 ? (
          <div className="cs-industry-empty">
            <BriefcaseBusiness size={25} />
            <strong>No industry experience added yet</strong>
            <p>Add your industry experience. You can add multiple industries and roles.</p>
          </div>
        ) : (
          records.map((record) => (
            <article className="cs-industry-card" key={record.id}>
              <div className="cs-industry-card-icon"><Factory size={19} /></div>
              <div className="cs-industry-card-content">
                <div className="cs-industry-card-title">
                  <h4>{record.jobTitle}</h4>
                  <span>{record.industry === "Other / Custom" ? record.customIndustry : record.industry}</span>
                </div>
                <p className="cs-industry-company">{record.organization}</p>
                <p className="cs-industry-meta">
                  {[record.location, record.country, record.employmentType].filter(Boolean).join(" · ")}
                </p>
                <p className="cs-industry-meta">
                  {record.startDate || "Start date not added"} – {record.isCurrent ? "Present" : record.endDate || "End date not added"}
                </p>
                {record.industrySkills && (
                  <p className="cs-industry-summary">
                    <strong>Skills:</strong> {record.industrySkills}
                  </p>
                )}
                {record.achievements && (
                  <p className="cs-industry-summary">
                    <strong>Achievements:</strong> {record.achievements}
                  </p>
                )}
              </div>
              <div className="cs-industry-card-actions">
                <button type="button" onClick={() => startEdit(record)} aria-label="Edit record">
                  <Pencil size={16} />
                </button>
                <button type="button" onClick={() => deleteRecord(record.id)} aria-label="Delete record">
                  <Trash2 size={16} />
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      {deletedRecords.length > 0 && (
        <div className="cs-industry-deleted">
          <h4><RotateCcw size={17} /> Recently Deleted</h4>
          {deletedRecords.map((entry) => (
            <div className="cs-industry-deleted-item" key={entry.id}>
              <span>
                {entry.record?.jobTitle || "Industry experience"} —{" "}
                {entry.record?.organization || "Organization"}
              </span>
              <button type="button" onClick={() => restoreRecord(entry)}>
                <RotateCcw size={14} /> Restore
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
