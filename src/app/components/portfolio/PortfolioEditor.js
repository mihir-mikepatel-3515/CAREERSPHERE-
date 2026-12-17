"use client";

import { useState } from "react";
import { Globe, Eye, EyeOff, Palette, RotateCcw, Sun, Moon } from "lucide-react";
import { PORTFOLIO_ACCENT_PRESETS } from "@/data/portfolioTemplates";
import AIProviderSelector from "@/app/components/ai/AIProviderSelector";

const SECTIONS = [
  ["about", "About Me"],
  ["experience", "Work Experience"],
  ["education", "Education"],
  ["skills", "Skills"],
  ["projects", "Projects"],
  ["certifications", "Certifications"],
  ["testimonials", "Testimonials & Impact"],
  ["contact", "Contact Information"],
];

export default function PortfolioEditor({
  value = {},
  onChange,
  projects = [],
  onAISelectionChange,
  onAIImprove,
  aiLoading = false,
  aiError = "",
  aiSuggestion,
  onAcceptAISuggestion,
  onDiscardAISuggestion,
}) {
  const [selectedProjectKey, setSelectedProjectKey] = useState("");

  function update(field, nextValue) {
    onChange({ ...value, [field]: nextValue });
  }

  const projectOptions = projects
    .map((project, index) => ({
      project,
      key: String(project?.id || project?.projectName || project?.name || project?.title || project?.description || project?.projectDescription || index),
      label: project?.projectName || project?.name || project?.title || `Project ${index + 1}`,
    }))
    .filter(({ project }) => project && typeof project === "object");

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

      <div className="cs-studio-section-toggles">
        <div className="cs-studio-subheading">
          <strong>AI copy assistant</strong>
        </div>
        <p>Draft profile-grounded portfolio copy. Review and accept suggestions before they change your preview.</p>
        <AIProviderSelector
          onChange={onAISelectionChange}
          disabled={aiLoading}
        />
        {aiError && <p className="resume-ai-error" role="alert">{aiError}</p>}
        {aiSuggestion && (
          <div className="cs-studio-ai-suggestion" aria-live="polite">
            <strong>Draft: {aiSuggestion.label}</strong>
            <p>{aiSuggestion.text}</p>
            <small>
              Generated with {aiSuggestion.provider}
              {aiSuggestion.fallbackUsed ? " (fallback provider)" : ""}. Review before accepting.
            </small>
            <div>
              <button type="button" className="resume-view-button" onClick={onAcceptAISuggestion}>
                Use suggestion
              </button>
              <button type="button" className="resume-view-button" onClick={onDiscardAISuggestion}>
                Discard
              </button>
            </div>
          </div>
        )}
      </div>

      <label className="cs-studio-field">
        <span>Portfolio title</span>
        <input
          value={value.title || ""}
          onChange={(event) => update("title", event.target.value)}
          placeholder="My Professional Portfolio"
        />
      </label>

      <div className="cs-studio-field">
        <label htmlFor="portfolio-tagline">Personal tagline</label>
        <input
          id="portfolio-tagline"
          value={value.tagline || ""}
          onChange={(event) => update("tagline", event.target.value)}
          placeholder="A short introduction about your work"
        />
        <button
          type="button"
          className="resume-view-button"
          onClick={() => onAIImprove?.("tagline")}
          disabled={aiLoading}
        >
          Suggest tagline
        </button>
      </div>

      <div className="cs-studio-field">
        <label htmlFor="portfolio-about">About me override</label>
        <textarea
          id="portfolio-about"
          rows={5}
          value={value.about || ""}
          onChange={(event) => update("about", event.target.value)}
          placeholder="Leave blank to use your approved professional summary"
        />
        <button
          type="button"
          className="resume-view-button"
          onClick={() => onAIImprove?.("about")}
          disabled={aiLoading}
        >
          Draft About copy
        </button>
      </div>

      {projectOptions.length > 0 && (
        <div className="cs-studio-field">
          <span>Project case study copy</span>
          <select
            value={selectedProjectKey}
            onChange={(event) => setSelectedProjectKey(event.target.value)}
            aria-label="Select a project for AI case study copy"
          >
            <option value="">Select a project</option>
            {projectOptions.map(({ key, label }) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
          <button
            type="button"
            className="resume-view-button"
            disabled={aiLoading || !selectedProjectKey}
            onClick={() => {
              const selected = projectOptions.find((item) => item.key === selectedProjectKey);
              if (selected) onAIImprove?.("project", selected.project, selected.key);
            }}
          >
            Draft case study description
          </button>
        </div>
      )}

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
          <Palette size={17} />
          <strong>Theme &amp; Accent</strong>
        </div>

        <div className="wx-editor-theme-row" role="group" aria-label="Theme polarity">
          {[
            ["default", "Auto"],
            ["light", "Light"],
            ["dark", "Dark"],
          ].map(([mode, label]) => {
            const active = (value.themeMode || "default") === mode;
            return (
              <button
                key={mode}
                type="button"
                className={`wx-theme-pill ${active ? "is-active" : ""}`}
                onClick={() => update("themeMode", mode)}
              >
                {mode === "light" && <Sun size={13} />}
                {mode === "dark" && <Moon size={13} />}
                {label}
              </button>
            );
          })}
        </div>

        <div className="wx-accent-swatch-row" role="group" aria-label="Accent color presets">
          <button
            type="button"
            className={`wx-accent-chip ${!value.accentColor ? "is-active" : ""}`}
            onClick={() => update("accentColor", "")}
            title="Template Default Accent"
          >
            Auto
          </button>
          {PORTFOLIO_ACCENT_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`wx-accent-dot ${
                value.accentColor === preset.value ? "is-active" : ""
              }`}
              style={{ backgroundColor: preset.value }}
              onClick={() => update("accentColor", preset.value)}
              title={preset.label}
              aria-label={preset.label}
            />
          ))}
          <input
            type="color"
            className="wx-accent-custom"
            value={value.accentColor || "#2563eb"}
            onChange={(event) => update("accentColor", event.target.value)}
            aria-label="Custom accent color"
          />
        </div>
      </div>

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
            projectCopy: {},
            visualMode: "studio-bento",
            themeMode: "default",
            accentColor: "",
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
