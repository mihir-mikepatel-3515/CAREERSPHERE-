
"use client";

import VoiceInput from "@/app/components/speech/VoiceInput";
import { useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Save,
  X,
  Users,
  RotateCcw,
} from "lucide-react";

const EMPTY_RECORD = {
  leadershipTitle: "",
  organization: "",
  leadershipLevel: "",
  teamSize: "",
  directReports: "",
  location: "",
  startDate: "",
  endDate: "",
  isCurrent: false,
  responsibilities: "",
  mentoringAndCoaching: "",
  decisionMaking: "",
  budgetAndResources: "",
  projectsLed: "",
  achievements: "",
  additionalNotes: "",
};

const LEADERSHIP_LEVELS = [
  "Team Lead",
  "Supervisor",
  "Assistant Manager",
  "Manager",
  "Senior Manager",
  "Department Head",
  "Director",
  "Executive Leadership",
  "Project Lead",
  "Other",
];

function createId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `leadership-${Date.now()}-${Math.random()
    .toString(16)
    .slice(2)}`;
}

function Field({ label, name, value, onChange, type = "text", placeholder }) {
  const inputEl = (
    <input
      type={type}
      name={name}
      value={value ?? ""}
      placeholder={placeholder || ""}
      onChange={onChange}
    />
  );
  return (
    <label className="cs-leadership-field">
      <span>{label}</span>
      {type === "text" ? (
        <VoiceInput ariaLabel={`Voice Input for ${label}`}>
          {inputEl}
        </VoiceInput>
      ) : (
        inputEl
      )}
    </label>
  );
}

function TextAreaField({ label, name, value, onChange, placeholder }) {
  return (
    <label className="cs-leadership-field cs-leadership-full">
      <span>{label}</span>
      <VoiceInput multiline ariaLabel={`Voice Input for ${label}`}>
        <textarea
          name={name}
          value={value ?? ""}
          placeholder={placeholder || ""}
          rows={4}
          onChange={onChange}
        />
      </VoiceInput>
    </label>
  );
}

export default function ManagementLeadershipForm({
  formData = {},
  onChange,
}) {
  const records = Array.isArray(formData.managementLeadership)
    ? formData.managementLeadership
    : [];

  const [editingId, setEditingId] = useState(null);
  const [record, setRecord] = useState(EMPTY_RECORD);
  const [error, setError] = useState("");

  function updateDraft(updatedRecords) {
    onChange({
      ...formData,
      managementLeadership: updatedRecords,
    });
  }

  function handleFieldChange(event) {
    const { name, value, type, checked } = event.target;

    setRecord((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  function resetForm() {
    setRecord(EMPTY_RECORD);
    setEditingId(null);
    setError("");
  }

  function startAdd() {
    setRecord(EMPTY_RECORD);
    setEditingId("new");
    setError("");
  }

  function startEdit(item) {
    setRecord({
      ...EMPTY_RECORD,
      ...item,
    });
    setEditingId(item.id);
    setError("");
  }

  function handleSave(event) {
    event.preventDefault();

    if (!record.leadershipTitle.trim()) {
      setError("Please enter your leadership role or title.");
      return;
    }

    if (!record.organization.trim()) {
      setError("Please enter the organization or company name.");
      return;
    }

    const savedRecord = {
      ...record,
      id: editingId && editingId !== "new" ? editingId : createId(),
      teamSize: record.teamSize.trim(),
      directReports: record.directReports.trim(),
      endDate: record.isCurrent ? "" : record.endDate,
    };

    let updatedRecords;

    if (editingId && editingId !== "new") {
      updatedRecords = records.map((item) =>
        item.id === editingId ? savedRecord : item
      );
    } else {
      updatedRecords = [...records, savedRecord];
    }

    updateDraft(updatedRecords);
    resetForm();
  }

  function handleDelete(id) {
    const confirmed = window.confirm(
      "Delete this leadership experience? It will be removed when you save this profile step."
    );

    if (!confirmed) return;

    updateDraft(records.filter((item) => item.id !== id));

    if (editingId === id) {
      resetForm();
    }
  }

  return (
    <section className="cs-leadership-form">
      <div className="cs-leadership-intro">
        <div className="cs-leadership-intro-icon">
          <Users size={23} />
        </div>

        <div>
          <h2>Management & Leadership</h2>
          <p>
            Highlight your experience leading teams, managing operations,
            mentoring people and delivering business results.
          </p>
        </div>
      </div>

      {!editingId && (
        <button
          type="button"
          className="cs-leadership-add-button"
          onClick={startAdd}
        >
          <Plus size={18} />
          Add Leadership Experience
        </button>
      )}

      {editingId && (
        <form className="cs-leadership-editor" onSubmit={handleSave}>
          <div className="cs-leadership-editor-heading">
            <div>
              <h3>
                {editingId === "new"
                  ? "Add Leadership Experience"
                  : "Edit Leadership Experience"}
              </h3>
              <p>Enter the details of your leadership responsibility.</p>
            </div>

            <button
              type="button"
              className="cs-leadership-icon-button"
              onClick={resetForm}
              aria-label="Close form"
            >
              <X size={19} />
            </button>
          </div>

          <div className="cs-leadership-grid">
            <Field
              label="Leadership Role / Title *"
              name="leadershipTitle"
              value={record.leadershipTitle}
              onChange={handleFieldChange}
              placeholder="e.g. Food Service Supervisor"
            />

            <Field
              label="Organization / Company *"
              name="organization"
              value={record.organization}
              onChange={handleFieldChange}
              placeholder="Company or organization name"
            />

            <label className="cs-leadership-field">
              <span>Leadership Level</span>
              <select
                name="leadershipLevel"
                value={record.leadershipLevel}
                onChange={handleFieldChange}
              >
                <option value="">Select level</option>
                {LEADERSHIP_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </label>

            <Field
              label="Location"
              name="location"
              value={record.location}
              onChange={handleFieldChange}
              placeholder="City, Country"
            />

            <Field
              label="Team Size"
              name="teamSize"
              value={record.teamSize}
              onChange={handleFieldChange}
              placeholder="e.g. 12"
            />

            <Field
              label="Number of Direct Reports"
              name="directReports"
              value={record.directReports}
              onChange={handleFieldChange}
              placeholder="e.g. 5"
            />

            <Field
              label="Start Date"
              name="startDate"
              value={record.startDate}
              onChange={handleFieldChange}
              type="date"
            />

            <Field
              label="End Date"
              name="endDate"
              value={record.endDate}
              onChange={handleFieldChange}
              type="date"
            />

            <label className="cs-leadership-current">
              <input
                type="checkbox"
                name="isCurrent"
                checked={Boolean(record.isCurrent)}
                onChange={handleFieldChange}
              />
              <span>I currently hold this leadership role</span>
            </label>

            <TextAreaField
              label="Leadership Responsibilities"
              name="responsibilities"
              value={record.responsibilities}
              onChange={handleFieldChange}
              placeholder="Describe the teams, operations or activities you were responsible for."
            />

            <TextAreaField
              label="Mentoring & Coaching"
              name="mentoringAndCoaching"
              value={record.mentoringAndCoaching}
              onChange={handleFieldChange}
              placeholder="Describe how you trained, coached or supported team members."
            />

            <TextAreaField
              label="Decision-Making Responsibilities"
              name="decisionMaking"
              value={record.decisionMaking}
              onChange={handleFieldChange}
              placeholder="Describe important decisions you were authorized to make."
            />

            <TextAreaField
              label="Budget & Resource Management"
              name="budgetAndResources"
              value={record.budgetAndResources}
              onChange={handleFieldChange}
              placeholder="Describe budget, staffing, inventory or resource responsibilities."
            />

            <TextAreaField
              label="Projects / Programs Led"
              name="projectsLed"
              value={record.projectsLed}
              onChange={handleFieldChange}
              placeholder="List projects, programs or improvement initiatives you led."
            />

            <TextAreaField
              label="Leadership Achievements"
              name="achievements"
              value={record.achievements}
              onChange={handleFieldChange}
              placeholder="Add measurable outcomes, improvements or team achievements."
            />

            <TextAreaField
              label="Additional Notes"
              name="additionalNotes"
              value={record.additionalNotes}
              onChange={handleFieldChange}
              placeholder="Any other relevant leadership information."
            />
          </div>

          {error && (
            <p className="cs-leadership-error">{error}</p>
          )}

          <div className="cs-leadership-form-actions">
            <button type="button" onClick={resetForm} className="cs-leadership-cancel">
              Cancel
            </button>

            <button type="submit" className="cs-leadership-save">
              <Save size={17} />
              Save Experience
            </button>
          </div>
        </form>
      )}

      <div className="cs-leadership-records">
        <div className="cs-leadership-records-heading">
          <h3>Your Leadership Experience</h3>
          <span>{records.length} record(s)</span>
        </div>

        {records.length === 0 ? (
          <div className="cs-leadership-empty">
            <Users size={30} />
            <h3>No leadership experience added yet</h3>
            <p>
              Add a leadership role, team responsibility or management
              experience. You can also skip this section for now.
            </p>
            {!editingId && (
              <button type="button" onClick={startAdd}>
                <Plus size={17} />
                Add Experience
              </button>
            )}
          </div>
        ) : (
          <div className="cs-leadership-list">
            {records.map((item) => (
              <article className="cs-leadership-card" key={item.id}>
                <div className="cs-leadership-card-top">
                  <div>
                    <h4>{item.leadershipTitle}</h4>
                    <p>{item.organization}</p>
                  </div>

                  <div className="cs-leadership-card-actions">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      aria-label="Edit leadership experience"
                      title="Edit"
                    >
                      <Pencil size={16} />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      aria-label="Delete leadership experience"
                      title="Delete"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                <div className="cs-leadership-meta">
                  {item.leadershipLevel && <span>{item.leadershipLevel}</span>}
                  {item.location && <span>{item.location}</span>}
                  {item.teamSize && <span>Team: {item.teamSize}</span>}
                  {item.directReports && (
                    <span>Direct reports: {item.directReports}</span>
                  )}
                </div>

                <p className="cs-leadership-dates">
                  {item.startDate || "Start date not specified"}
                  {" – "}
                  {item.isCurrent ? "Present" : item.endDate || "Not specified"}
                </p>

                {item.responsibilities && (
                  <p className="cs-leadership-description">
                    <strong>Responsibilities:</strong> {item.responsibilities}
                  </p>
                )}

                {item.achievements && (
                  <p className="cs-leadership-description">
                    <strong>Achievements:</strong> {item.achievements}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

