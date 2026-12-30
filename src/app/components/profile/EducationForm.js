
"use client";
import VoiceInput from "@/app/components/speech/VoiceInput";

import { useEffect, useState } from "react";
import {
  GraduationCap,
  Plus,
  Pencil,
  Trash2,
  RotateCcw,
  Save,
  X,
  BookOpen,
} from "lucide-react";

import {
  getDeletedProfileRecords,
  restoreDeletedProfileRecord,
} from "@/lib/profileManager";

const EMPTY_FORM = {
  degree: "",
  fieldOfStudy: "",
  institution: "",
  institutionLocation: "",
  country: "",
  startDate: "",
  endDate: "",
  isCurrentlyStudying: false,
  gradeType: "Percentage",
  grade: "",
  description: "",
  achievements: "",
};

function createId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `education-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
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

export default function EducationForm({ formData = {}, onChange }) {
  const educationRecords = Array.isArray(formData.education)
    ? formData.education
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
    const records = getDeletedProfileRecords() || [];

    setDeletedRecords(
      records.filter((entry) => entry.section === "education")
    );
  }

  function updateEducationRecords(records) {
    onChange({
      ...formData,
      education: records,
    });
  }

  function handleFieldChange(event) {
    const { name, value, type, checked } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
      ...(name === "isCurrentlyStudying" && checked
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

    if (!form.degree.trim()) {
      setError("Please enter your degree or qualification.");
      return;
    }

    if (!form.institution.trim()) {
      setError("Please enter your college or university name.");
      return;
    }

    if (
      form.startDate &&
      form.endDate &&
      !form.isCurrentlyStudying &&
      form.endDate < form.startDate
    ) {
      setError("Graduation date cannot be earlier than start date.");
      return;
    }

    const record = {
      ...form,
      id: editingId || createId(),
      degree: form.degree.trim(),
      fieldOfStudy: form.fieldOfStudy.trim(),
      institution: form.institution.trim(),
      institutionLocation: form.institutionLocation.trim(),
      country: form.country.trim(),
      grade: form.grade.trim(),
      description: form.description.trim(),
      achievements: form.achievements.trim(),
      isCurrentlyStudying: Boolean(form.isCurrentlyStudying),
    };

    let updatedRecords;

    if (editingId) {
      updatedRecords = educationRecords.map((item) =>
        item.id === editingId ? record : item
      );
    } else {
      updatedRecords = [...educationRecords, record];
    }

    updateEducationRecords(updatedRecords);
    cancelForm();
  }

  function handleDelete(recordId) {
    const confirmed = window.confirm(
      "Are you sure you want to remove this education record? It will be deleted when you save this profile step."
    );

    if (!confirmed) return;

    updateEducationRecords(
      educationRecords.filter((item) => item.id !== recordId)
    );

    if (editingId === recordId) {
      cancelForm();
    }
  }

  function handleRestore(entry) {
    const confirmed = window.confirm(
      "Restore this deleted education record?"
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
      !educationRecords.some((item) => item.id === restoredRecord.id)
    ) {
      updateEducationRecords([...educationRecords, restoredRecord]);
    }

    loadDeletedRecords();
  }

  return (
    <div className="cs-panel cs-education-form">
      <div className="cs-form-section-heading">
        <div>
          <div className="cs-form-heading-icon">
            <GraduationCap size={21} />
          </div>

          <h2>Education</h2>

          <p>
            Add your academic qualifications, degrees, diplomas and other
            educational achievements.
          </p>
        </div>

        {!showForm && (
          <button
            type="button"
            className="cs-section-add-button"
            onClick={openAddForm}
          >
            <Plus size={17} />
            Add Education
          </button>
        )}
      </div>

      <div className="cs-education-note">
        <BookOpen size={17} />
        <span>
          Add each qualification separately. You can add multiple education
          records.
        </span>
      </div>

      {educationRecords.length === 0 && !showForm && (
        <div className="cs-empty-record">
          <GraduationCap size={30} />
          <h3>No education added yet</h3>
          <p>
            Add your highest qualification or start with your earliest degree.
          </p>

          <button
            type="button"
            className="cs-primary-button"
            onClick={openAddForm}
          >
            <Plus size={17} />
            Add Your First Education
          </button>
        </div>
      )}

      {educationRecords.length > 0 && (
        <div className="cs-education-list">
          {educationRecords.map((record) => (
            <article className="cs-record-card" key={record.id}>
              <div className="cs-education-record-icon">
                <GraduationCap size={21} />
              </div>

              <div className="cs-record-content">
                <h3>{record.degree || "Education"}</h3>

                {record.fieldOfStudy && (
                  <p className="cs-education-field">
                    {record.fieldOfStudy}
                  </p>
                )}

                <p className="cs-education-institution">
                  {record.institution}
                </p>

                {(record.institutionLocation || record.country) && (
                  <p className="cs-education-location">
                    {[record.institutionLocation, record.country]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                )}

                <div className="cs-education-meta">
                  {record.startDate && (
                    <span>{formatDate(record.startDate)}</span>
                  )}

                  {record.startDate && (
                    <span aria-hidden="true"> – </span>
                  )}

                  <span>
                    {record.isCurrentlyStudying
                      ? "Present"
                      : formatDate(record.endDate) || "End date not added"}
                  </span>
                </div>

                {record.grade && (
                  <p className="cs-education-grade">
                    {record.gradeType}: {record.grade}
                  </p>
                )}

                {record.description && (
                  <p className="cs-record-description">
                    {record.description}
                  </p>
                )}
              </div>

              <div className="cs-record-actions">
                <button
                  type="button"
                  onClick={() => openEditForm(record)}
                  aria-label="Edit education"
                  title="Edit"
                >
                  <Pencil size={17} />
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(record.id)}
                  aria-label="Delete education"
                  title="Delete"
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
            <h3>{editingId ? "Edit Education" : "Add Education"}</h3>

            <button
              type="button"
              className="cs-cancel-button"
              onClick={cancelForm}
              aria-label="Close form"
            >
              <X size={18} />
            </button>
          </div>

          {error && <div className="cs-form-error">{error}</div>}

          <div className="cs-form-grid">
            <div className="cs-field">
              <label htmlFor="education-degree">
                Degree / Qualification *
              </label>

              <input
                id="education-degree"
                name="degree"
                value={form.degree}
                onChange={handleFieldChange}
                placeholder="e.g. Bachelor of Computer Science"
                required
              />
            </div>

            <div className="cs-field">
              <label htmlFor="education-field">Field of Study</label>

              <input
                id="education-field"
                name="fieldOfStudy"
                value={form.fieldOfStudy}
                onChange={handleFieldChange}
                placeholder="e.g. Computer Science"
              />
            </div>

            <div className="cs-field cs-full-field">
              <label htmlFor="education-institution">
                College / University *
              </label>

              <input
                id="education-institution"
                name="institution"
                value={form.institution}
                onChange={handleFieldChange}
                placeholder="Enter institution name"
                required
              />
            </div>

            <div className="cs-field">
              <label htmlFor="education-location">
                Institution Location
              </label>

              <input
                id="education-location"
                name="institutionLocation"
                value={form.institutionLocation}
                onChange={handleFieldChange}
                placeholder="e.g. Vadodara"
              />
            </div>

            <div className="cs-field">
              <label htmlFor="education-country">Country</label>

              <input
                id="education-country"
                name="country"
                value={form.country}
                onChange={handleFieldChange}
                placeholder="e.g. India"
              />
            </div>

            <div className="cs-field">
              <label htmlFor="education-start">Start Date</label>

              <input
                id="education-start"
                type="month"
                name="startDate"
                value={form.startDate}
                onChange={handleFieldChange}
              />
            </div>

            <div className="cs-field">
              <label htmlFor="education-end">Graduation / End Date</label>

              <input
                id="education-end"
                type="month"
                name="endDate"
                value={form.endDate}
                onChange={handleFieldChange}
                disabled={form.isCurrentlyStudying}
              />
            </div>

            <div className="cs-field cs-full-field">
              <label className="cs-education-checkbox">
                <input
                  type="checkbox"
                  name="isCurrentlyStudying"
                  checked={form.isCurrentlyStudying}
                  onChange={handleFieldChange}
                />
                I am currently studying here
              </label>
            </div>

            <div className="cs-field">
              <label htmlFor="education-grade-type">Grade Type</label>

              <select
                id="education-grade-type"
                name="gradeType"
                value={form.gradeType}
                onChange={handleFieldChange}
              >
                <option value="Percentage">Percentage</option>
                <option value="CGPA">CGPA</option>
                <option value="GPA">GPA</option>
                <option value="Grade">Grade</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="cs-field">
              <label htmlFor="education-grade">Grade / Score</label>

              <input
                id="education-grade"
                name="grade"
                value={form.grade}
                onChange={handleFieldChange}
                placeholder="e.g. 8.5 CGPA or 75%"
              />
            </div>

            <div className="cs-field cs-full-field">
              <label htmlFor="education-description">
                Description / Relevant Coursework
              </label>

              <VoiceInput multiline ariaLabel="Voice Input for education description">
                <textarea
                  id="education-description"
                  name="description"
                  rows={3}
                  value={form.description}
                  onChange={handleFieldChange}
                  placeholder="Add relevant subjects, coursework or details..."
                />
              </VoiceInput>
            </div>

            <div className="cs-field cs-full-field">
              <label htmlFor="education-achievements">
                Academic Achievements
              </label>

              <VoiceInput multiline ariaLabel="Voice Input for academic achievements">
                <textarea
                  id="education-achievements"
                  name="achievements"
                  rows={3}
                  value={form.achievements}
                  onChange={handleFieldChange}
                  placeholder="Scholarships, awards, academic achievements..."
                />
              </VoiceInput>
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

            <button type="submit" className="cs-primary-button">
              <Save size={17} />
              {editingId ? "Update Education" : "Add Education"}
            </button>
          </div>
        </form>
      )}

      {deletedRecords.length > 0 && (
        <div className="cs-education-deleted">
          <h3>
            <RotateCcw size={17} />
            Recently Deleted Education
          </h3>

          {deletedRecords.map((entry) => (
            <div className="cs-education-deleted-item" key={entry.id}>
              <div>
                <strong>
                  {entry.record?.degree || "Education record"}
                </strong>
                <p>{entry.record?.institution || ""}</p>
              </div>

              <button
                type="button"
                onClick={() => handleRestore(entry)}
                title="Restore education"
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
