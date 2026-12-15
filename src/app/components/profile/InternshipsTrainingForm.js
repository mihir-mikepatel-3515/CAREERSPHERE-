
"use client";

import { useEffect, useState } from "react";
import {
  GraduationCap,
  Plus,
  Pencil,
  Trash2,
  RotateCcw,
  Save,
  X,
  BriefcaseBusiness,
  BookOpen,
} from "lucide-react";

import {
  getDeletedProfileRecords,
  restoreDeletedProfileRecord,
} from "@/lib/profileManager";

const EMPTY_FORM = {
  title: "",
  organization: "",
  trainingType: "Internship",
  fieldOfStudy: "",
  location: "",
  country: "",
  startDate: "",
  endDate: "",
  isOngoing: false,
  skillsLearned: "",
  description: "",
  certificateName: "",
  certificateId: "",
};

function createId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `training-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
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

export default function InternshipsTrainingForm({
  formData = {},
  onChange,
}) {
  const records = Array.isArray(formData.internshipsTraining)
    ? formData.internshipsTraining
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
      deleted.filter((entry) => entry.section === "internshipsTraining")
    );
  }

  function updateRecords(updatedRecords) {
    onChange({
      ...formData,
      internshipsTraining: updatedRecords,
    });
  }

  function handleFieldChange(event) {
    const { name, value, type, checked } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
      ...(name === "isOngoing" && checked ? { endDate: "" } : {}),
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

    if (!form.title.trim()) {
      setError("Please enter the internship or training title.");
      return;
    }

    if (!form.organization.trim()) {
      setError("Please enter the organization or institute name.");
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
      title: form.title.trim(),
      organization: form.organization.trim(),
      fieldOfStudy: form.fieldOfStudy.trim(),
      location: form.location.trim(),
      country: form.country.trim(),
      skillsLearned: form.skillsLearned.trim(),
      description: form.description.trim(),
      certificateName: form.certificateName.trim(),
      certificateId: form.certificateId.trim(),
      isOngoing: Boolean(form.isOngoing),
    };

    let updatedRecords;

    if (editingId) {
      updatedRecords = records.map((item) =>
        item.id === editingId ? record : item
      );
    } else {
      updatedRecords = [...records, record];
    }

    updateRecords(updatedRecords);
    cancelForm();
  }

  function handleDelete(recordId) {
    const confirmed = window.confirm(
      "Remove this internship or training record? It will be deleted when you save this profile step."
    );

    if (!confirmed) return;

    updateRecords(records.filter((item) => item.id !== recordId));

    if (editingId === recordId) {
      cancelForm();
    }
  }

  function handleRestore(entry) {
    const confirmed = window.confirm(
      "Restore this deleted internship or training record?"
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
    <div className="cs-panel cs-internship-form">
      <div className="cs-form-section-heading">
        <div>
          <div className="cs-form-heading-icon">
            <GraduationCap size={21} />
          </div>

          <h2>Internships & Training</h2>

          <p>
            Showcase your internships, industrial training, workshops and
            professional learning experiences.
          </p>
        </div>

        {!showForm && (
          <button
            type="button"
            className="cs-section-add-button"
            onClick={openAddForm}
          >
            <Plus size={17} />
            Add Experience
          </button>
        )}
      </div>

      <div className="cs-internship-note">
        <BookOpen size={17} />
        <span>
          Add each internship or training programme separately. You can add
          multiple records.
        </span>
      </div>

      {records.length === 0 && !showForm && (
        <div className="cs-empty-record">
          <BriefcaseBusiness size={30} />

          <h3>No internships or training added yet</h3>

          <p>
            Add your practical training, internship or professional learning
            experience.
          </p>

          <button
            type="button"
            className="cs-primary-button"
            onClick={openAddForm}
          >
            <Plus size={17} />
            Add Your First Record
          </button>
        </div>
      )}

      {records.length > 0 && (
        <div className="cs-internship-list">
          {records.map((record) => (
            <article className="cs-record-card" key={record.id}>
              <div className="cs-internship-record-icon">
                <BriefcaseBusiness size={21} />
              </div>

              <div className="cs-record-content">
                <h3>{record.title || "Internship / Training"}</h3>

                <p className="cs-internship-organization">
                  {record.organization}
                </p>

                <div className="cs-internship-tags">
                  <span>{record.trainingType || "Training"}</span>

                  {record.fieldOfStudy && (
                    <span>{record.fieldOfStudy}</span>
                  )}

                  {record.isOngoing && (
                    <span className="cs-internship-current">
                      Ongoing
                    </span>
                  )}
                </div>

                {(record.location || record.country) && (
                  <p className="cs-internship-location">
                    {[record.location, record.country]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                )}

                <div className="cs-education-meta">
                  {record.startDate && (
                    <span>{formatDate(record.startDate)}</span>
                  )}

                  {record.startDate && <span> – </span>}

                  <span>
                    {record.isOngoing
                      ? "Present"
                      : formatDate(record.endDate) || "End date not added"}
                  </span>
                </div>

                {record.skillsLearned && (
                  <p className="cs-internship-skills">
                    <strong>Skills learned:</strong> {record.skillsLearned}
                  </p>
                )}

                {record.description && (
                  <p className="cs-record-description">
                    {record.description}
                  </p>
                )}

                {record.certificateName && (
                  <p className="cs-internship-certificate">
                    Certificate: {record.certificateName}
                  </p>
                )}
              </div>

              <div className="cs-record-actions">
                <button
                  type="button"
                  onClick={() => openEditForm(record)}
                  title="Edit"
                  aria-label="Edit training record"
                >
                  <Pencil size={17} />
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(record.id)}
                  title="Delete"
                  aria-label="Delete training record"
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
              {editingId ? "Edit Internship / Training" : "Add Internship / Training"}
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

          {error && <div className="cs-form-error">{error}</div>}

          <div className="cs-form-grid">
            <div className="cs-field">
              <label htmlFor="training-title">
                Internship / Training Title *
              </label>

              <input
                id="training-title"
                name="title"
                value={form.title}
                onChange={handleFieldChange}
                placeholder="e.g. Web Development Internship"
                required
              />
            </div>

            <div className="cs-field">
              <label htmlFor="training-type">Training Type</label>

              <select
                id="training-type"
                name="trainingType"
                value={form.trainingType}
                onChange={handleFieldChange}
              >
                <option value="Internship">Internship</option>
                <option value="Industrial Training">Industrial Training</option>
                <option value="Technical Training">Technical Training</option>
                <option value="Professional Training">Professional Training</option>
                <option value="Workshop">Workshop</option>
                <option value="Bootcamp">Bootcamp</option>
                <option value="Apprenticeship">Apprenticeship</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="cs-field cs-full-field">
              <label htmlFor="training-organization">
                Organization / Institute *
              </label>

              <input
                id="training-organization"
                name="organization"
                value={form.organization}
                onChange={handleFieldChange}
                placeholder="Enter company or institute name"
                required
              />
            </div>

            <div className="cs-field">
              <label htmlFor="training-field">Field / Specialization</label>

              <input
                id="training-field"
                name="fieldOfStudy"
                value={form.fieldOfStudy}
                onChange={handleFieldChange}
                placeholder="e.g. React Native Development"
              />
            </div>

            <div className="cs-field">
              <label htmlFor="training-location">Location</label>

              <input
                id="training-location"
                name="location"
                value={form.location}
                onChange={handleFieldChange}
                placeholder="e.g. Ahmedabad"
              />
            </div>

            <div className="cs-field">
              <label htmlFor="training-country">Country</label>

              <input
                id="training-country"
                name="country"
                value={form.country}
                onChange={handleFieldChange}
                placeholder="e.g. India"
              />
            </div>

            <div className="cs-field">
              <label htmlFor="training-start">Start Date</label>

              <input
                id="training-start"
                type="month"
                name="startDate"
                value={form.startDate}
                onChange={handleFieldChange}
              />
            </div>

            <div className="cs-field">
              <label htmlFor="training-end">End Date</label>

              <input
                id="training-end"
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
                This internship / training is currently ongoing
              </label>
            </div>

            <div className="cs-field cs-full-field">
              <label htmlFor="training-skills">Skills Learned</label>

              <textarea
                id="training-skills"
                name="skillsLearned"
                rows={3}
                value={form.skillsLearned}
                onChange={handleFieldChange}
                placeholder="e.g. JavaScript, React, HTML, CSS..."
              />
            </div>

            <div className="cs-field cs-full-field">
              <label htmlFor="training-description">Description</label>

              <textarea
                id="training-description"
                name="description"
                rows={4}
                value={form.description}
                onChange={handleFieldChange}
                placeholder="Describe your responsibilities, learning and practical work..."
              />
            </div>

            <div className="cs-field">
              <label htmlFor="training-certificate">
                Certificate Name
              </label>

              <input
                id="training-certificate"
                name="certificateName"
                value={form.certificateName}
                onChange={handleFieldChange}
                placeholder="e.g. Full Stack Development Certificate"
              />
            </div>

            <div className="cs-field">
              <label htmlFor="training-certificate-id">
                Certificate ID
              </label>

              <input
                id="training-certificate-id"
                name="certificateId"
                value={form.certificateId}
                onChange={handleFieldChange}
                placeholder="Optional certificate number"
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

            <button type="submit" className="cs-primary-button">
              <Save size={17} />
              {editingId ? "Update Record" : "Add Record"}
            </button>
          </div>
        </form>
      )}

      {deletedRecords.length > 0 && (
        <div className="cs-education-deleted">
          <h3>
            <RotateCcw size={17} />
            Recently Deleted Records
          </h3>

          {deletedRecords.map((entry) => (
            <div className="cs-education-deleted-item" key={entry.id}>
              <div>
                <strong>
                  {entry.record?.title || "Internship / Training"}
                </strong>

                <p>{entry.record?.organization || ""}</p>
              </div>

              <button
                type="button"
                onClick={() => handleRestore(entry)}
                title="Restore record"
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
