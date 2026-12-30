
"use client";

import VoiceInput from "@/app/components/speech/VoiceInput";
import { useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Save,
  X,
  FolderKanban,
  ExternalLink,
  Code,
} from "lucide-react";

const EMPTY_PROJECT = {
  projectName: "",
  projectType: "",
  role: "",
  organization: "",
  industry: "",
  startDate: "",
  endDate: "",
  isOngoing: false,
  projectStatus: "",
  description: "",
  responsibilities: "",
  technologies: "",
  tools: "",
  keyFeatures: "",
  achievements: "",
  teamSize: "",
  projectUrl: "",
  repositoryUrl: "",
  additionalNotes: "",
};

const PROJECT_TYPES = [
  "Personal Project",
  "Academic Project",
  "Professional Project",
  "Freelance Project",
  "Open Source Project",
  "Research Project",
  "Other",
];

const PROJECT_STATUSES = [
  "Completed",
  "In Progress",
  "On Hold",
  "Maintained",
  "Discontinued",
];

function createId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `project-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function ProjectField({
  label,
  name,
  value,
  onChange,
  type = "text",
  placeholder = "",
  disabled = false,
}) {
  const inputEl = (
    <input
      type={type}
      name={name}
      value={value ?? ""}
      onChange={onChange}
      placeholder={placeholder}
      disabled={disabled}
    />
  );
  return (
    <label className="cs-project-field">
      <span>{label}</span>
      {type === "text" ? (
        <VoiceInput disabled={disabled} ariaLabel={`Voice Input for ${label}`}>
          {inputEl}
        </VoiceInput>
      ) : (
        inputEl
      )}
    </label>
  );
}

function ProjectTextarea({ label, name, value, onChange, placeholder }) {
  return (
    <label className="cs-project-field cs-project-full">
      <span>{label}</span>
      <VoiceInput multiline ariaLabel={`Voice Input for ${label}`}>
        <textarea
          name={name}
          value={value ?? ""}
          onChange={onChange}
          placeholder={placeholder}
          rows={4}
        />
      </VoiceInput>
    </label>
  );
}

export default function ProjectsForm({ formData = {}, onChange }) {
  const projects = Array.isArray(formData.projects) ? formData.projects : [];

  const [editingId, setEditingId] = useState(null);
  const [project, setProject] = useState(EMPTY_PROJECT);
  const [error, setError] = useState("");

  function updateProjects(updatedProjects) {
    onChange({
      ...formData,
      projects: updatedProjects,
    });
  }

  function handleChange(event) {
    const { name, value, type, checked } = event.target;

    setProject((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  function startAdd() {
    setProject({ ...EMPTY_PROJECT });
    setEditingId("new");
    setError("");
  }

  function startEdit(item) {
    setProject({
      ...EMPTY_PROJECT,
      ...item,
    });
    setEditingId(item.id);
    setError("");
  }

  function resetForm() {
    setProject({ ...EMPTY_PROJECT });
    setEditingId(null);
    setError("");
  }

  function handleSave(event) {
    event.preventDefault();

    if (!project.projectName.trim()) {
      setError("Please enter a project name.");
      return;
    }

    if (!project.description.trim()) {
      setError("Please add a short project description.");
      return;
    }

    const savedProject = {
      ...project,
      id: editingId && editingId !== "new" ? editingId : createId(),
      endDate: project.isOngoing ? "" : project.endDate,
    };

    const updatedProjects =
      editingId && editingId !== "new"
        ? projects.map((item) =>
            item.id === editingId ? savedProject : item
          )
        : [...projects, savedProject];

    updateProjects(updatedProjects);
    resetForm();
  }

  function handleDelete(id) {
    const confirmed = window.confirm(
      "Delete this project? It will be removed when you save this profile step."
    );

    if (!confirmed) return;

    updateProjects(projects.filter((item) => item.id !== id));

    if (editingId === id) {
      resetForm();
    }
  }

  return (
    <section className="cs-projects-form">
      <div className="cs-project-intro">
        <div className="cs-project-intro-icon">
          <FolderKanban size={23} />
        </div>

        <div>
          <h2>Projects</h2>
          <p>
            Showcase the projects you have built, contributed to, researched
            or managed. Add your role, skills, technologies and results.
          </p>
        </div>
      </div>

      {!editingId && (
        <button
          type="button"
          className="cs-project-add-button"
          onClick={startAdd}
        >
          <Plus size={18} />
          Add Project
        </button>
      )}

      {editingId && (
        <form className="cs-project-editor" onSubmit={handleSave}>
          <div className="cs-project-editor-heading">
            <div>
              <h3>
                {editingId === "new" ? "Add New Project" : "Edit Project"}
              </h3>
              <p>
                Provide accurate details about your contribution to this
                project.
              </p>
            </div>

            <button
              type="button"
              className="cs-project-icon-button"
              onClick={resetForm}
              aria-label="Close project form"
            >
              <X size={19} />
            </button>
          </div>

          <div className="cs-project-grid">
            <ProjectField
              label="Project Name *"
              name="projectName"
              value={project.projectName}
              onChange={handleChange}
              placeholder="e.g. Restaurant Management System"
            />

            <label className="cs-project-field">
              <span>Project Type</span>
              <select
                name="projectType"
                value={project.projectType}
                onChange={handleChange}
              >
                <option value="">Select project type</option>
                {PROJECT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>

            <ProjectField
              label="Your Role"
              name="role"
              value={project.role}
              onChange={handleChange}
              placeholder="e.g. Full Stack Developer"
            />

            <ProjectField
              label="Organization / Client"
              name="organization"
              value={project.organization}
              onChange={handleChange}
              placeholder="Company, college or client"
            />

            <ProjectField
              label="Industry / Domain"
              name="industry"
              value={project.industry}
              onChange={handleChange}
              placeholder="e.g. Hospitality, FinTech, Education"
            />

            <ProjectField
              label="Team Size"
              name="teamSize"
              value={project.teamSize}
              onChange={handleChange}
              placeholder="e.g. 4"
            />

            <ProjectField
              label="Start Date"
              name="startDate"
              value={project.startDate}
              onChange={handleChange}
              type="date"
            />

            <ProjectField
              label="End Date"
              name="endDate"
              value={project.isOngoing ? "" : project.endDate}
              onChange={handleChange}
              type="date"
              disabled={Boolean(project.isOngoing)}
            />

            <label className="cs-project-current">
              <input
                type="checkbox"
                name="isOngoing"
                checked={Boolean(project.isOngoing)}
                onChange={handleChange}
              />
              <span>This project is currently ongoing</span>
            </label>

            <label className="cs-project-field">
              <span>Project Status</span>
              <select
                name="projectStatus"
                value={project.projectStatus}
                onChange={handleChange}
              >
                <option value="">Select status</option>
                {PROJECT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>

            <ProjectTextarea
              label="Project Description *"
              name="description"
              value={project.description}
              onChange={handleChange}
              placeholder="What problem does this project solve? What does it do?"
            />

            <ProjectTextarea
              label="Your Responsibilities / Contributions"
              name="responsibilities"
              value={project.responsibilities}
              onChange={handleChange}
              placeholder="Explain exactly what you personally designed, developed or managed."
            />

            <ProjectTextarea
              label="Technologies / Programming Languages"
              name="technologies"
              value={project.technologies}
              onChange={handleChange}
              placeholder="e.g. React, Next.js, Node.js, PostgreSQL, JavaScript"
            />

            <ProjectTextarea
              label="Tools & Platforms"
              name="tools"
              value={project.tools}
              onChange={handleChange}
              placeholder="e.g. Git, GitHub, VS Code, Figma, AWS"
            />

            <ProjectTextarea
              label="Key Features"
              name="keyFeatures"
              value={project.keyFeatures}
              onChange={handleChange}
              placeholder="List the important features or modules."
            />

            <ProjectTextarea
              label="Results & Achievements"
              name="achievements"
              value={project.achievements}
              onChange={handleChange}
              placeholder="Mention measurable results where available. Do not guess numbers."
            />

            <ProjectField
              label="Live Project URL"
              name="projectUrl"
              value={project.projectUrl}
              onChange={handleChange}
              placeholder="https://your-project.com"
            />

            <ProjectField
              label="GitHub / Repository URL"
              name="repositoryUrl"
              value={project.repositoryUrl}
              onChange={handleChange}
              placeholder="https://github.com/username/project"
            />

            <ProjectTextarea
              label="Additional Notes"
              name="additionalNotes"
              value={project.additionalNotes}
              onChange={handleChange}
              placeholder="Any other relevant project details."
            />
          </div>

          {error && <p className="cs-project-error">{error}</p>}

          <div className="cs-project-form-actions">
            <button
              type="button"
              className="cs-project-cancel"
              onClick={resetForm}
            >
              Cancel
            </button>

            <button type="submit" className="cs-project-save">
              <Save size={17} />
              Save Project
            </button>
          </div>
        </form>
      )}

      <div className="cs-project-records">
        <div className="cs-project-records-heading">
          <h3>Your Projects</h3>
          <span>{projects.length} project(s)</span>
        </div>

        {projects.length === 0 ? (
          <div className="cs-project-empty">
            <FolderKanban size={31} />
            <h3>No projects added yet</h3>
            <p>
              Add academic, personal, professional, freelance or open-source
              projects. You can also skip this section for now.
            </p>

            {!editingId && (
              <button type="button" onClick={startAdd}>
                <Plus size={17} />
                Add Your First Project
              </button>
            )}
          </div>
        ) : (
          <div className="cs-project-list">
            {projects.map((item) => (
              <article className="cs-project-card" key={item.id}>
                <div className="cs-project-card-top">
                  <div className="cs-project-card-icon">
                    <FolderKanban size={20} />
                  </div>

                  <div className="cs-project-card-title">
                    <h4>{item.projectName}</h4>
                    <p>
                      {[item.role, item.organization]
                        .filter(Boolean)
                        .join(" · ") || "Project details"}
                    </p>
                  </div>

                  <div className="cs-project-card-actions">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      aria-label="Edit project"
                      title="Edit"
                    >
                      <Pencil size={16} />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      aria-label="Delete project"
                      title="Delete"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                <div className="cs-project-meta">
                  {item.projectType && <span>{item.projectType}</span>}
                  {item.industry && <span>{item.industry}</span>}
                  {item.projectStatus && <span>{item.projectStatus}</span>}
                  {item.teamSize && <span>Team: {item.teamSize}</span>}
                </div>

                {item.description && (
                  <p className="cs-project-description">{item.description}</p>
                )}

                {item.technologies && (
                  <p className="cs-project-detail">
                    <strong>Technologies:</strong> {item.technologies}
                  </p>
                )}

                {item.achievements && (
                  <p className="cs-project-detail">
                    <strong>Results:</strong> {item.achievements}
                  </p>
                )}

                <p className="cs-project-dates">
                  {item.startDate || "Start date not specified"}
                  {" – "}
                  {item.isOngoing
                    ? "Present"
                    : item.endDate || "Not specified"}
                </p>

                {(item.projectUrl || item.repositoryUrl) && (
                  <div className="cs-project-links">
                    {item.projectUrl && (
                      <a
                        href={item.projectUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <ExternalLink size={15} />
                        Live Project
                      </a>
                    )}

                    {item.repositoryUrl && (
                      <a
                        href={item.repositoryUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                       <Code size={16} />
                        Repository
                      </a>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
