
"use client";

import {
  FileText,
  UserRound,
  Eye,
  EyeOff,
  RotateCcw,
} from "lucide-react";

const SECTIONS = [
  ["summary", "Professional Summary"],
  ["experience", "Work Experience"],
  ["education", "Education"],
  ["skills", "Skills"],
  ["projects", "Projects"],
  ["certifications", "Certifications"],
  ["languages", "Languages"],
];

export default function ResumeEditor({ value = {}, onChange }) {
  function update(field, nextValue) {
    onChange({
      ...value,
      [field]: nextValue,
    });
  }

  const visibleSections = value.visibleSections || [
    "summary",
    "experience",
    "education",
    "skills",
    "projects",
    "certifications",
    "languages",
  ];

  function toggleSection(section) {
    const next = visibleSections.includes(section)
      ? visibleSections.filter((item) => item !== section)
      : [...visibleSections, section];

    update("visibleSections", next);
  }

  return (
    <div className="cs-studio-editor">
      <div className="cs-studio-panel-heading">
        <div className="cs-studio-panel-icon">
          <FileText size={20} />
        </div>
        <div>
          <h2>Customize your resume</h2>
          <p>These edits are saved separately from your Master Profile.</p>
        </div>
      </div>

      <label className="cs-studio-field">
        <span>Resume name</span>
        <input
          value={value.resumeTitle || ""}
          onChange={(event) => update("resumeTitle", event.target.value)}
          placeholder="My Professional Resume"
        />
      </label>

      <label className="cs-studio-field">
        <span>Target job title</span>
        <input
          value={value.targetRole || ""}
          onChange={(event) => update("targetRole", event.target.value)}
          placeholder="e.g. Frontend Developer"
        />
      </label>

      <label className="cs-studio-field">
        <span>Headline override</span>
        <input
          value={value.headline || ""}
          onChange={(event) => update("headline", event.target.value)}
          placeholder="Leave blank to use your Master Profile headline"
        />
      </label>

      <label className="cs-studio-field">
        <span>Summary override</span>
        <textarea
          rows={5}
          value={value.summary || ""}
          onChange={(event) => update("summary", event.target.value)}
          placeholder="Leave blank to use your approved professional summary"
        />
      </label>

      <label className="cs-studio-field">
        <span>Additional skills for this resume</span>
        <textarea
          rows={3}
          value={value.additionalSkills || ""}
          onChange={(event) => update("additionalSkills", event.target.value)}
          placeholder="Add job-specific skills, separated by commas"
        />
      </label>

      <div className="cs-studio-section-toggles">
        <div className="cs-studio-subheading">
          <UserRound size={17} />
          <strong>Show or hide resume sections</strong>
        </div>

        {SECTIONS.map(([key, label]) => {
          const visible = visibleSections.includes(key);

          return (
            <button
              key={key}
              type="button"
              className="cs-studio-toggle-row"
              onClick={() => toggleSection(key)}
            >
              <span>{label}</span>
              {visible ? <Eye size={17} /> : <EyeOff size={17} />}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className="cs-studio-reset-button"
        onClick={() =>
          onChange({
            resumeTitle: "My Professional Resume",
            targetRole: "",
            headline: "",
            summary: "",
            additionalSkills: "",
            visibleSections: SECTIONS.map(([key]) => key),
          })
        }
      >
        <RotateCcw size={16} />
        Reset resume customizations
      </button>
    </div>
  );
}
