
"use client";
import VoiceInput from "@/app/components/speech/VoiceInput";

import { useEffect, useState } from "react";
import {
  BriefcaseBusiness,
  Plus,
  Pencil,
  Trash2,
  X,
  Save,
  RotateCcw,
  MapPin,
  CalendarDays,
  Building2,
} from "lucide-react";

import {
  getDeletedProfileRecords,
  restoreDeletedProfileRecord,
} from "@/lib/profileManager";

const EMPTY_FORM = {
  company: "",
  jobTitle: "",
  employmentType: "",
  industry: "",
  location: "",
  startDate: "",
  endDate: "",
  isCurrent: false,
  responsibilities: "",
  achievements: "",
  technologies: "",
  salary: "",
  salaryCurrency: "INR",
};

function createId() {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }

  return `work-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function formatDate(value) {
  if (!value) return "";

  const date = new Date(`${value}-01`);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
  });
}

export default function WorkExperienceForm({
  value = [],
  onChange,
}) {
  const records = Array.isArray(value) ? value : [];

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [deletedRecords, setDeletedRecords] = useState([]);

  useEffect(() => {
    refreshDeletedRecords();
  }, []);

  function refreshDeletedRecords() {
    const deleted = getDeletedProfileRecords();

    setDeletedRecords(
      deleted.filter((item) => item.section === "workExperience")
    );
  }

  function updateField(field, nextValue) {
    setFormData((previous) => ({
      ...previous,
      [field]: nextValue,
    }));
  }

  function openAddForm() {
    setEditingId(null);
    setFormData({ ...EMPTY_FORM });
    setFormError("");
    setShowForm(true);
  }

  function openEditForm(record) {
    setEditingId(record.id);

    setFormData({
      ...EMPTY_FORM,
      ...record,
      isCurrent: Boolean(record.isCurrent),
    });

    setFormError("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setFormData({ ...EMPTY_FORM });
    setFormError("");
  }

  function handleSubmit(event) {
    event.preventDefault();

    if (!formData.company.trim()) {
      setFormError("Please enter the company or organisation name.");
      return;
    }

    if (!formData.jobTitle.trim()) {
      setFormError("Please enter your job title or designation.");
      return;
    }

    if (
      formData.startDate &&
      formData.endDate &&
      !formData.isCurrent &&
      formData.endDate < formData.startDate
    ) {
      setFormError("End date cannot be earlier than start date.");
      return;
    }

    const cleanRecord = {
      ...formData,
      company: formData.company.trim(),
      jobTitle: formData.jobTitle.trim(),
      industry: formData.industry.trim(),
      location: formData.location.trim(),
      responsibilities: formData.responsibilities.trim(),
      achievements: formData.achievements.trim(),
      technologies: formData.technologies.trim(),
      salary: formData.salary.trim(),
      endDate: formData.isCurrent ? "" : formData.endDate,
    };

    let updatedRecords;

    if (editingId) {
      updatedRecords = records.map((record) =>
        record.id === editingId
          ? { ...record, ...cleanRecord, id: editingId }
          : record
      );
    } else {
      updatedRecords = [
        ...records,
        {
          id: createId(),
          ...cleanRecord,
        },
      ];
    }

    onChange?.(updatedRecords);
    closeForm();
  }

  function handleRemove(record) {
    const confirmed = window.confirm(
      `Remove "${record.jobTitle}" at "${record.company}"? This will be applied to your profile when you save this section. You can restore a saved deleted record later.`
    );

    if (!confirmed) return;

    onChange?.(
      records.filter((item) => item.id !== record.id)
    );

    if (editingId === record.id) {
      closeForm();
    }
  }

  function handleRestore(entry) {
    const result = restoreDeletedProfileRecord(entry.id);

    if (!result?.success) {
      setFormError(
        result?.message || "Unable to restore this experience."
      );
      return;
    }

    const restoredRecord = entry.record;

    const alreadyExists = records.some(
      (record) => record.id === restoredRecord.id
    );

    if (!alreadyExists) {
      onChange?.([...records, restoredRecord]);
    }

    refreshDeletedRecords();
    setFormError("");
  }

  return (
    <section className="cs-panel cs-form-panel cs-work-experience">
      <div className="cs-form-section-heading">
        <div className="cs-form-heading-icon">
          <BriefcaseBusiness size={20} />
        </div>

        <div>
          <h2>Work Experience</h2>
          <p>
            Add your current and previous employment. Each role
            should be a separate record.
          </p>
        </div>

        <button
          type="button"
          className="cs-primary-button cs-section-add-button"
          onClick={openAddForm}
        >
          <Plus size={16} />
          Add Experience
        </button>
      </div>

      <div className="cs-work-experience-note">
        <BriefcaseBusiness size={17} />
        <p>
          Include full-time, part-time, contract, freelance and
          self-employment experience. You can add multiple roles
          at the same company.
        </p>
      </div>

      {records.length === 0 ? (
        <div className="cs-empty-record cs-work-empty">
          <BriefcaseBusiness size={28} />
          <h3>No work experience added yet</h3>
          <p>
            Add your current or previous job to build your career history.
          </p>

          <button
            type="button"
            className="cs-primary-button"
            onClick={openAddForm}
          >
            <Plus size={16} />
            Add Your First Experience
          </button>
        </div>
      ) : (
        <div className="cs-work-record-list">
          {records.map((record) => (
            <article className="cs-record-card" key={record.id}>
              <div className="cs-work-record-icon">
                <Building2 size={20} />
              </div>

              <div className="cs-work-record-content">
                <h3>{record.jobTitle || "Untitled Role"}</h3>

                <p className="cs-work-company">
                  {record.company || "Company not specified"}
                </p>

                <div className="cs-work-meta">
                  {record.location && (
                    <span>
                      <MapPin size={13} />
                      {record.location}
                    </span>
                  )}

                  {(record.startDate || record.endDate || record.isCurrent) && (
                    <span>
                      <CalendarDays size={13} />
                      {formatDate(record.startDate)}
                      {" – "}
                      {record.isCurrent
                        ? "Present"
                        : formatDate(record.endDate) || "Not specified"}
                    </span>
                  )}
                </div>

                <div className="cs-work-tags">
                  {record.employmentType && (
                    <span>{record.employmentType}</span>
                  )}

                  {record.industry && (
                    <span>{record.industry}</span>
                  )}

                  {record.isCurrent && (
                    <span className="cs-work-current-tag">
                      Current Job
                    </span>
                  )}
                </div>

                {record.responsibilities && (
                  <p className="cs-work-description">
                    {record.responsibilities}
                  </p>
                )}
              </div>

              <div className="cs-record-actions">
                <button
                  type="button"
                  title="Edit experience"
                  aria-label={`Edit ${record.jobTitle}`}
                  onClick={() => openEditForm(record)}
                >
                  <Pencil size={16} />
                </button>

                <button
                  type="button"
                  title="Remove experience"
                  aria-label={`Remove ${record.jobTitle}`}
                  onClick={() => handleRemove(record)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {showForm && (
        <form className="cs-record-form" onSubmit={handleSubmit}>
          <div className="cs-record-form-heading">
            <div>
              <h3>
                {editingId ? "Edit Work Experience" : "Add Work Experience"}
              </h3>
              <p>
                Enter accurate details about this employment.
              </p>
            </div>

            <button
              type="button"
              aria-label="Close form"
              onClick={closeForm}
            >
              <X size={18} />
            </button>
          </div>

          <div className="cs-form-grid">
            <div className="cs-field">
              <label htmlFor="work-company">
                Company / Organisation *
              </label>
              <input
                id="work-company"
                value={formData.company}
                onChange={(event) =>
                  updateField("company", event.target.value)
                }
                placeholder="Example: ABC Technologies"
                required
              />
            </div>

            <div className="cs-field">
              <label htmlFor="work-job-title">
                Job Title / Designation *
              </label>
              <input
                id="work-job-title"
                value={formData.jobTitle}
                onChange={(event) =>
                  updateField("jobTitle", event.target.value)
                }
                placeholder="Example: Frontend Developer"
                required
              />
            </div>

            <div className="cs-field">
              <label htmlFor="work-employment-type">
                Employment Type
              </label>
              <select
                id="work-employment-type"
                value={formData.employmentType}
                onChange={(event) =>
                  updateField("employmentType", event.target.value)
                }
              >
                <option value="">Select employment type</option>
                <option value="Full-time">Full-time</option>
                <option value="Part-time">Part-time</option>
                <option value="Contract">Contract</option>
                <option value="Freelance">Freelance</option>
                <option value="Internship">Internship</option>
                <option value="Self-employed">Self-employed</option>
                <option value="Temporary">Temporary</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="cs-field">
              <label htmlFor="work-industry">Industry</label>
              <input
                id="work-industry"
                value={formData.industry}
                onChange={(event) =>
                  updateField("industry", event.target.value)
                }
                placeholder="Example: Information Technology"
              />
            </div>

            <div className="cs-field">
              <label htmlFor="work-location">Location</label>
              <input
                id="work-location"
                value={formData.location}
                onChange={(event) =>
                  updateField("location", event.target.value)
                }
                placeholder="City, Country or Remote"
              />
            </div>

            <div className="cs-field">
              <label htmlFor="work-start-date">Start Date</label>
              <input
                id="work-start-date"
                type="month"
                value={formData.startDate}
                onChange={(event) =>
                  updateField("startDate", event.target.value)
                }
              />
            </div>

            <div className="cs-field">
              <label htmlFor="work-end-date">End Date</label>
              <input
                id="work-end-date"
                type="month"
                value={formData.endDate}
                disabled={formData.isCurrent}
                onChange={(event) =>
                  updateField("endDate", event.target.value)
                }
              />
            </div>
          </div>

          <label className="cs-record-checkbox">
            <input
              type="checkbox"
              checked={formData.isCurrent}
              onChange={(event) =>
                updateField("isCurrent", event.target.checked)
              }
            />
            I currently work here
          </label>

          <div className="cs-field cs-work-full-field">
            <label htmlFor="work-responsibilities">
              Responsibilities
            </label>
            <VoiceInput multiline ariaLabel="Voice Input for responsibilities">
              <textarea
                id="work-responsibilities"
                rows={4}
                value={formData.responsibilities}
                onChange={(event) =>
                  updateField("responsibilities", event.target.value)
                }
                placeholder="Describe your actual day-to-day responsibilities..."
              />
            </VoiceInput>
          </div>

          <div className="cs-field cs-work-full-field">
            <label htmlFor="work-achievements">
              Achievements
            </label>
            <VoiceInput multiline ariaLabel="Voice Input for achievements">
              <textarea
                id="work-achievements"
                rows={4}
                value={formData.achievements}
                onChange={(event) =>
                  updateField("achievements", event.target.value)
                }
                placeholder="Mention measurable or other verified achievements..."
              />
            </VoiceInput>
          </div>

          <div className="cs-field cs-work-full-field">
            <label htmlFor="work-technologies">
              Technologies / Tools / Systems
            </label>
            <VoiceInput multiline ariaLabel="Voice Input for technologies and tools">
              <textarea
                id="work-technologies"
                rows={3}
                value={formData.technologies}
                onChange={(event) =>
                  updateField("technologies", event.target.value)
                }
                placeholder="Example: React, JavaScript, POS, CRM..."
              />
            </VoiceInput>
          </div>

          <div className="cs-work-private-section">
            <h4>Private Employment Information (Optional)</h4>
            <p>
              Salary is private profile information and should not
              be included in resume exports by default.
            </p>

            <div className="cs-form-grid">
              <div className="cs-field">
                <label htmlFor="work-salary">Salary</label>
                <input
                  id="work-salary"
                  type="text"
                  inputMode="decimal"
                  value={formData.salary}
                  onChange={(event) =>
                    updateField("salary", event.target.value)
                  }
                  placeholder="Optional"
                />
              </div>

              <div className="cs-field">
                <label htmlFor="work-salary-currency">
                  Salary Currency
                </label>
                <select
                  id="work-salary-currency"
                  value={formData.salaryCurrency}
                  onChange={(event) =>
                    updateField("salaryCurrency", event.target.value)
                  }
                >
                  <option value="INR">INR - Indian Rupee</option>
                  <option value="CAD">CAD - Canadian Dollar</option>
                  <option value="USD">USD - US Dollar</option>
                  <option value="EUR">EUR - Euro</option>
                  <option value="GBP">GBP - British Pound</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>
          </div>

          {formError && (
            <p className="cs-form-error" role="alert">
              {formError}
            </p>
          )}

          <div className="cs-record-form-actions">
            <button
              type="button"
              className="cs-cancel-button"
              onClick={closeForm}
            >
              Cancel
            </button>

            <button type="submit" className="cs-primary-button">
              <Save size={16} />
              {editingId ? "Update Experience" : "Add Experience"}
            </button>
          </div>
        </form>
      )}

      {deletedRecords.length > 0 && (
        <div className="cs-work-deleted-section">
          <h3>Recently Deleted Work Experience</h3>
          <p>
            Restore a deleted employment record if you removed it by mistake.
          </p>

          {deletedRecords.map((entry) => (
            <div className="cs-work-deleted-item" key={entry.id}>
              <div>
                <strong>
                  {entry.record?.jobTitle || "Untitled Role"}
                </strong>
                <span>{entry.record?.company || "Company not specified"}</span>
              </div>

              <button
                type="button"
                className="cs-cancel-button"
                onClick={() => handleRestore(entry)}
              >
                <RotateCcw size={15} />
                Restore
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
