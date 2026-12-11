
"use client";

import { useEffect, useState } from "react";

import {
  Plus,
  Pencil,
  Trash2,
  RotateCcw,
  Save,
  X,
  Milestone,
  CalendarDays,
  BriefcaseBusiness,
} from "lucide-react";

import {
  getDeletedProfileRecords,
  restoreDeletedProfileRecord,
} from "@/lib/profileManager";

const EMPTY_FORM = {
  recordType: "Career Gap",
  reason: "",
  startDate: "",
  endDate: "",
  isOngoing: false,
  previousRole: "",
  nextRole: "",
  previousIndustry: "",
  nextIndustry: "",
  activities: "",
  skillsGained: "",
  explanation: "",
};

function createId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `career-transition-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 9)}`;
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

export default function CareerGapsTransitionsForm({
  formData = {},
  onChange,
}) {
  const records = Array.isArray(formData.careerGapsTransitions)
    ? formData.careerGapsTransitions
    : [];

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [deletedRecords, setDeletedRecords] = useState([]);

  useEffect(() => {
    loadDeletedRecords();
  }, []);

  function loadDeletedRecords() {
    const deleted = getDeletedProfileRecords() || [];

    setDeletedRecords(
      deleted.filter(
        (entry) => entry.section === "careerGapsTransitions"
      )
    );
  }

  function updateRecords(updatedRecords) {
    onChange({
      ...formData,
      careerGapsTransitions: updatedRecords,
    });
  }

  function handleFieldChange(event) {
    const { name, value, type, checked } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
      ...(name === "isOngoing" && checked
        ? { endDate: "" }
        : {}),
    }));
  }

  function openAddForm() {
    setForm({ ...EMPTY_FORM });
    setEditingId(null);
    setError("");
    setShowForm(true);
  }

  function openEditForm(record) {
    setForm({
      ...EMPTY_FORM,
      ...record,
    });

    setEditingId(record.id);
    setError("");
    setShowForm(true);
  }

  function cancelForm() {
    setForm({ ...EMPTY_FORM });
    setEditingId(null);
    setError("");
    setShowForm(false);
  }

  function handleSave(event) {
    event.preventDefault();
    setError("");

    if (!form.reason.trim()) {
      setError("Please select or enter the reason for this career gap or transition.");
      return;
    }

    if (
      form.startDate &&
      form.endDate &&
      !form.isOngoing &&
      form.endDate < form.startDate
    ) {
      setError("End date cannot be earlier than start date.");
      return;
    }

    const record = {
      ...form,
      id: editingId || createId(),
      reason: form.reason.trim(),
      previousRole: form.previousRole.trim(),
      nextRole: form.nextRole.trim(),
      previousIndustry: form.previousIndustry.trim(),
      nextIndustry: form.nextIndustry.trim(),
      activities: form.activities.trim(),
      skillsGained: form.skillsGained.trim(),
      explanation: form.explanation.trim(),
      isOngoing: Boolean(form.isOngoing),
    };

    const updatedRecords = editingId
      ? records.map((item) =>
          item.id === editingId ? record : item
        )
      : [...records, record];

    updateRecords(updatedRecords);
    cancelForm();
  }

  function handleDelete(recordId) {
    const confirmed = window.confirm(
      "Remove this career gap or transition? It will be deleted when you save this profile step."
    );

    if (!confirmed) return;

    updateRecords(
      records.filter((item) => item.id !== recordId)
    );

    if (editingId === recordId) {
      cancelForm();
    }
  }

  function handleRestore(entry) {
    const confirmed = window.confirm(
      "Restore this deleted career gap or transition?"
    );

    if (!confirmed) return;

    const result = restoreDeletedProfileRecord(entry.id);

    if (!result?.success) {
      setError("Unable to restore this record. Please try again.");
      return;
    }

    const restoredRecord = entry.record;

    if (
      restoredRecord &&
      !records.some((item) => item.id === restoredRecord.id)
    ) {
      updateRecords([...records, restoredRecord]);
    }

    loadDeletedRecords();
  }

  return (
    <div className="cs-panel cs-career-gap-form">
      <div className="cs-form-section-heading">
        <div>
          <div className="cs-form-heading-icon">
            <Milestone size={21} />
          </div>

          <h2>Career Gaps & Career Transitions</h2>

          <p>
            Explain career breaks, employment gaps and changes
            in your professional direction.
          </p>
        </div>

        {!showForm && (
          <button
            type="button"
            className="cs-section-add-button"
            onClick={openAddForm}
          >
            <Plus size={17} />
            Add Record
          </button>
        )}
      </div>

      <div className="cs-career-gap-note">
        <BriefcaseBusiness size={18} />

        <span>
          Career gaps are a normal part of many professional journeys.
          Share only the information you are comfortable including.
        </span>
      </div>

      {records.length === 0 && !showForm && (
        <div className="cs-empty-record">
          <CalendarDays size={30} />

          <h3>No career gaps or transitions added</h3>

          <p>
            If you have taken a career break or changed your career
            direction, you can document it here.
          </p>

          <button
            type="button"
            className="cs-primary-button"
            onClick={openAddForm}
          >
            <Plus size={17} />
            Add Career Gap / Transition
          </button>
        </div>
      )}

      {records.length > 0 && (
        <div className="cs-career-gap-list">
          {records.map((record) => (
            <article className="cs-record-card" key={record.id}>
              <div className="cs-career-gap-icon">
                <Milestone size={21} />
              </div>

              <div className="cs-record-content">
                <h3>{record.recordType}</h3>

                <p className="cs-career-gap-reason">
                  {record.reason}
                </p>

                <div className="cs-career-gap-meta">
                  {record.startDate && (
                    <span>{formatDate(record.startDate)}</span>
                  )}

                  {record.startDate && <span> – </span>}

                  <span>
                    {record.isOngoing
                      ? "Present"
                      : formatDate(record.endDate) ||
                        "End date not added"}
                  </span>
                </div>

                {(record.previousRole || record.nextRole) && (
                  <div className="cs-career-gap-transition">
                    {record.previousRole && (
                      <p>
                        <strong>Previous role:</strong>{" "}
                        {record.previousRole}
                      </p>
                    )}

                    {record.nextRole && (
                      <p>
                        <strong>Next role:</strong>{" "}
                        {record.nextRole}
                      </p>
                    )}
                  </div>
                )}

                {record.explanation && (
                  <p className="cs-record-description">
                    {record.explanation}
                  </p>
                )}

                {record.activities && (
                  <p className="cs-career-gap-detail">
                    <strong>Activities:</strong> {record.activities}
                  </p>
                )}

                {record.skillsGained && (
                  <p className="cs-career-gap-detail">
                    <strong>Skills gained:</strong> {record.skillsGained}
                  </p>
                )}
              </div>

              <div className="cs-record-actions">
                <button
                  type="button"
                  onClick={() => openEditForm(record)}
                  title="Edit"
                  aria-label="Edit career record"
                >
                  <Pencil size={17} />
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(record.id)}
                  title="Delete"
                  aria-label="Delete career record"
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {showForm && (
        <form className="cs-record-form" onSubmit={handleSave}>
          <div className="cs-record-form-heading">
            <h3>
              {editingId ? "Edit Career Record" : "Add Career Record"}
            </h3>

            <button
              type="button"
              className="cs-cancel-button"
              onClick={cancelForm}
              aria-label="Close form"
            >
              <X size={18} />
            </button>
          </div>

          {error && (
            <div className="cs-form-error">{error}</div>
          )}

          <div className="cs-form-grid">
            <div className="cs-field">
              <label htmlFor="career-record-type">
                Record Type *
              </label>

              <select
                id="career-record-type"
                name="recordType"
                value={form.recordType}
                onChange={handleFieldChange}
              >
                <option value="Career Gap">Career Gap</option>
                <option value="Career Transition">Career Transition</option>
                <option value="Career Break">Career Break</option>
                <option value="Relocation">Relocation</option>
                <option value="Further Education">Further Education</option>
                <option value="Family Responsibility">Family Responsibility</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="cs-field">
              <label htmlFor="career-reason">
                Reason *
              </label>

              <select
                id="career-reason"
                name="reason"
                value={form.reason}
                onChange={handleFieldChange}
                required
              >
                <option value="">Select a reason</option>
                <option value="Higher Education">
                  Higher Education
                </option>
                <option value="Family Responsibilities">
                  Family Responsibilities
                </option>
                <option value="Health and Personal Reasons">
                  Health and Personal Reasons
                </option>
                <option value="Relocation">
                  Relocation
                </option>
                <option value="Job Search">
                  Job Search
                </option>
                <option value="Career Change">
                  Career Change
                </option>
                <option value="Skill Development">
                  Skill Development
                </option>
                <option value="Entrepreneurship">
                  Entrepreneurship
                </option>
                <option value="Travel">
                  Travel
                </option>
                <option value="Other">
                  Other
                </option>
              </select>
            </div>

            <div className="cs-field">
              <label htmlFor="career-gap-start">
                Start Date
              </label>

              <input
                id="career-gap-start"
                type="month"
                name="startDate"
                value={form.startDate}
                onChange={handleFieldChange}
              />
            </div>

            <div className="cs-field">
              <label htmlFor="career-gap-end">
                End Date
              </label>

              <input
                id="career-gap-end"
                type="month"
                name="endDate"
                value={form.endDate}
                onChange={handleFieldChange}
                disabled={form.isOngoing}
              />
            </div>

            <div className="cs-field cs-full-field">
              <label className="cs-education-checkbox">
                <input
                  type="checkbox"
                  name="isOngoing"
                  checked={form.isOngoing}
                  onChange={handleFieldChange}
                />

                This period is currently ongoing
              </label>
            </div>

            <div className="cs-field">
              <label htmlFor="career-previous-role">
                Previous Role
              </label>

              <input
                id="career-previous-role"
                name="previousRole"
                value={form.previousRole}
                onChange={handleFieldChange}
                placeholder="e.g. Food Service Supervisor"
              />
            </div>

            <div className="cs-field">
              <label htmlFor="career-next-role">
                Next Role / Target Role
              </label>

              <input
                id="career-next-role"
                name="nextRole"
                value={form.nextRole}
                onChange={handleFieldChange}
                placeholder="e.g. Full Stack Developer"
              />
            </div>

            <div className="cs-field">
              <label htmlFor="career-previous-industry">
                Previous Industry
              </label>

              <input
                id="career-previous-industry"
                name="previousIndustry"
                value={form.previousIndustry}
                onChange={handleFieldChange}
                placeholder="e.g. Hospitality"
              />
            </div>

            <div className="cs-field">
              <label htmlFor="career-next-industry">
                New / Target Industry
              </label>

              <input
                id="career-next-industry"
                name="nextIndustry"
                value={form.nextIndustry}
                onChange={handleFieldChange}
                placeholder="e.g. Information Technology"
              />
            </div>

            <div className="cs-field cs-full-field">
              <label htmlFor="career-activities">
                Activities During This Period
              </label>

              <textarea
                id="career-activities"
                name="activities"
                rows={3}
                value={form.activities}
                onChange={handleFieldChange}
                placeholder="e.g. Studied, completed courses, worked on personal projects..."
              />
            </div>

            <div className="cs-field cs-full-field">
              <label htmlFor="career-skills">
                Skills Developed
              </label>

              <textarea
                id="career-skills"
                name="skillsGained"
                rows={3}
                value={form.skillsGained}
                onChange={handleFieldChange}
                placeholder="Mention skills, knowledge or qualifications gained..."
              />
            </div>

            <div className="cs-field cs-full-field">
              <label htmlFor="career-explanation">
                Additional Explanation
              </label>

              <textarea
                id="career-explanation"
                name="explanation"
                rows={4}
                value={form.explanation}
                onChange={handleFieldChange}
                placeholder="Provide a short professional explanation if you wish..."
              />
            </div>
          </div>

          <div className="cs-record-form-actions">
            <button
              type="button"
              className="cs-cancel-button"
              onClick={cancelForm}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="cs-primary-button"
            >
              <Save size={17} />
              {editingId ? "Update Record" : "Add Record"}
            </button>
          </div>
        </form>
      )}

      {deletedRecords.length > 0 && (
        <div className="cs-career-gap-deleted">
          <h3>
            <RotateCcw size={17} />
            Recently Deleted Records
          </h3>

          {deletedRecords.map((entry) => (
            <div
              className="cs-education-deleted-item"
              key={entry.id}
            >
              <div>
                <strong>
                  {entry.record?.recordType || "Career Record"}
                </strong>

                <p>{entry.record?.reason || ""}</p>
              </div>

              <button
                type="button"
                onClick={() => handleRestore(entry)}
              >
                <RotateCcw size={15} />
                Restore
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
