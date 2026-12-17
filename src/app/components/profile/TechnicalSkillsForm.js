
"use client";

import { useEffect, useState } from "react";

import {
  Plus,
  Pencil,
  Trash2,
  RotateCcw,
  Save,
  X,
  Code2,
  Star,
} from "lucide-react";

import {
  getDeletedProfileRecords,
  restoreDeletedProfileRecord,
} from "@/lib/profileManager";

const EMPTY_FORM = {
  skillName: "",
  category: "Programming Languages",
  proficiency: "Intermediate",
  yearsOfExperience: "",
  lastUsed: "",
  description: "",
};

const SKILL_CATEGORIES = [
  "Programming Languages",
  "Frontend Development",
  "Backend Development",
  "Database",
  "Frameworks & Libraries",
  "Cloud & DevOps",
  "Tools & Platforms",
  "Testing & Quality Assurance",
  "Cybersecurity",
  "Data & Analytics",
  "Design & Multimedia",
  "Other",
];

const PROFICIENCY_LEVELS = [
  "Beginner",
  "Intermediate",
  "Advanced",
  "Expert",
];

function createId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `technical-skill-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 9)}`;
}

export default function TechnicalSkillsForm({
  formData = {},
  onChange,
}) {
  const records = Array.isArray(formData.technicalSkills)
    ? formData.technicalSkills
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
        (entry) => entry.section === "technicalSkills"
      )
    );
  }

  function updateRecords(updatedRecords) {
    onChange({
      ...formData,
      technicalSkills: updatedRecords,
    });
  }

  function handleFieldChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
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

    if (!form.skillName.trim()) {
      setError("Please enter a skill name.");
      return;
    }

    if (
      form.yearsOfExperience !== "" &&
      (Number(form.yearsOfExperience) < 0 ||
        Number(form.yearsOfExperience) > 60)
    ) {
      setError("Please enter a valid experience between 0 and 60 years.");
      return;
    }

    const record = {
      ...form,
      id: editingId || createId(),
      skillName: form.skillName.trim(),
      yearsOfExperience:
        form.yearsOfExperience === ""
          ? ""
          : Number(form.yearsOfExperience),
      description: form.description.trim(),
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
      "Remove this skill? It will be deleted when you save this profile step."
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
      "Restore this deleted technical skill?"
    );

    if (!confirmed) return;

    const result = restoreDeletedProfileRecord(entry.id);

    if (!result?.success) {
      setError("Unable to restore this skill. Please try again.");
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
    <div className="cs-panel cs-technical-skills-form">
      <div className="cs-form-section-heading">
        <div>
          <div className="cs-form-heading-icon">
            <Code2 size={21} />
          </div>

          <h2>Technical Skills</h2>

          <p>
            Add the technologies, tools, programming languages
            and technical abilities you have learned or used.
          </p>
        </div>

        {!showForm && (
          <button
            type="button"
            className="cs-section-add-button"
            onClick={openAddForm}
          >
            <Plus size={17} />
            Add Skill
          </button>
        )}
      </div>

      <div className="cs-technical-skills-note">
        <Star size={17} />

        <span>
          Add skills you can confidently discuss in an interview.
          Be accurate about your proficiency and experience.
        </span>
      </div>

      {records.length === 0 && !showForm && (
        <div className="cs-empty-record">
          <Code2 size={30} />

          <h3>No technical skills added yet</h3>

          <p>
            Start by adding your programming languages,
            frameworks, databases or professional tools.
          </p>

          <button
            type="button"
            className="cs-primary-button"
            onClick={openAddForm}
          >
            <Plus size={17} />
            Add Your First Skill
          </button>
        </div>
      )}

      {records.length > 0 && (
        <div className="cs-technical-skills-list">
          {records.map((record) => (
            <article
              className="cs-record-card"
              key={record.id}
            >
              <div className="cs-technical-skill-icon">
                <Code2 size={21} />
              </div>

              <div className="cs-record-content">
                <h3>{record.skillName}</h3>

                <div className="cs-technical-skill-tags">
                  <span>{record.category}</span>
                  <span>{record.proficiency}</span>
                </div>

                <div className="cs-technical-skill-meta">
                  {record.yearsOfExperience !== "" && (
                    <span>
                      {record.yearsOfExperience}{" "}
                      {Number(record.yearsOfExperience) === 1
                        ? "year"
                        : "years"}{" "}
                      experience
                    </span>
                  )}

                  {record.lastUsed && (
                    <span>Last used: {record.lastUsed}</span>
                  )}
                </div>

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
                  title="Edit"
                  aria-label={`Edit ${record.skillName}`}
                >
                  <Pencil size={17} />
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(record.id)}
                  title="Delete"
                  aria-label={`Delete ${record.skillName}`}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {showForm && (
        <form
          className="cs-record-form"
          onSubmit={handleSave}
        >
          <div className="cs-record-form-heading">
            <h3>
              {editingId ? "Edit Technical Skill" : "Add Technical Skill"}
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
            <div className="cs-form-error">
              {error}
            </div>
          )}

          <div className="cs-form-grid">
            <div className="cs-field">
              <label htmlFor="technical-skill-name">
                Skill Name *
              </label>

              <input
                id="technical-skill-name"
                name="skillName"
                value={form.skillName}
                onChange={handleFieldChange}
                placeholder="e.g. JavaScript, React.js, PostgreSQL"
                required
              />
            </div>

            <div className="cs-field">
              <label htmlFor="technical-skill-category">
                Skill Category
              </label>

              <select
                id="technical-skill-category"
                name="category"
                value={form.category}
                onChange={handleFieldChange}
              >
               {SKILL_CATEGORIES.map((category) => (
  <option key={category} value={category}>
    {category}
  </option>
))}
              </select>
            </div>

            <div className="cs-field">
              <label htmlFor="technical-skill-proficiency">
                Proficiency Level
              </label>

              <select
                id="technical-skill-proficiency"
                name="proficiency"
                value={form.proficiency}
                onChange={handleFieldChange}
              >
                {PROFICIENCY_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </div>

            <div className="cs-field">
              <label htmlFor="technical-skill-experience">
                Years of Experience
              </label>

              <input
                id="technical-skill-experience"
                type="number"
                name="yearsOfExperience"
                min="0"
                max="60"
                step="0.5"
                value={form.yearsOfExperience}
                onChange={handleFieldChange}
                placeholder="e.g. 2.5"
              />
            </div>

            <div className="cs-field">
              <label htmlFor="technical-skill-last-used">
                Last Used
              </label>

              <input
                id="technical-skill-last-used"
                name="lastUsed"
                value={form.lastUsed}
                onChange={handleFieldChange}
                placeholder="e.g. 2026 or Present"
              />
            </div>

            <div className="cs-field cs-full-field">
              <label htmlFor="technical-skill-description">
                Additional Details
              </label>

              <textarea
                id="technical-skill-description"
                name="description"
                rows={3}
                value={form.description}
                onChange={handleFieldChange}
                placeholder="Describe how you have used this skill..."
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
              {editingId ? "Update Skill" : "Add Skill"}
            </button>
          </div>
        </form>
      )}

      {deletedRecords.length > 0 && (
        <div className="cs-technical-skills-deleted">
          <h3>
            <RotateCcw size={17} />
            Recently Deleted Skills
          </h3>

          {deletedRecords.map((entry) => (
            <div
              className="cs-education-deleted-item"
              key={entry.id}
            >
              <div>
                <strong>
                  {entry.record?.skillName || "Technical Skill"}
                </strong>

                <p>
                  {entry.record?.category || ""}
                </p>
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
