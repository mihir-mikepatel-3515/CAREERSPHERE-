
"use client";

import { Globe, Eye, EyeOff, RotateCcw } from "lucide-react";

const SECTIONS = [
  ["about", "About Me"],
  ["experience", "Work Experience"],
  ["education", "Education"],
  ["skills", "Skills"],
  ["projects", "Projects"],
  ["certifications", "Certifications"],
  ["contact", "Contact Information"],
];

export default function PortfolioEditor({ value = {}, onChange }) {
  function update(field, nextValue) {
    onChange({ ...value, [field]: nextValue });
  }

  const visibleSections = value.visibleSections || SECTIONS.map(([key]) => key);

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
          <Globe size={20} />
        </div>
        <div>
          <h2>Customize your portfolio</h2>
          <p>Personalize this portfolio without changing your Master Profile.</p>
        </div>
      </div>

      <label className="cs-studio-field">
        <span>Portfolio title</span>
        <input
          value={value.title || ""}
          onChange={(event) => update("title", event.target.value)}
          placeholder="My Professional Portfolio"
        />
      </label>

      <label className="cs-studio-field">
        <span>Personal tagline</span>
        <input
          value={value.tagline || ""}
          onChange={(event) => update("tagline", event.target.value)}
          placeholder="A short introduction about your work"
        />
      </label>

      <label className="cs-studio-field">
        <span>About me override</span>
        <textarea
          rows={5}
          value={value.about || ""}
          onChange={(event) => update("about", event.target.value)}
          placeholder="Leave blank to use your approved professional summary"
        />
      </label>

      <label className="cs-studio-field">
        <span>Featured project IDs or names</span>
        <input
          value={value.featuredProjects || ""}
          onChange={(event) => update("featuredProjects", event.target.value)}
          placeholder="Project names separated by commas"
        />
      </label>

      <div className="cs-studio-section-toggles">
        <div className="cs-studio-subheading">
          <Eye size={17} />
          <strong>Portfolio sections</strong>
        </div>

        {SECTIONS.map(([key, label]) => {
          const visible = visibleSections.includes(key);

          return (
            <button
              type="button"
              key={key}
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
            title: "My Professional Portfolio",
            tagline: "",
            about: "",
            featuredProjects: "",
            visibleSections: SECTIONS.map(([key]) => key),
          })
        }
      >
        <RotateCcw size={16} />
        Reset portfolio customizations
      </button>
    </div>
  );
}
