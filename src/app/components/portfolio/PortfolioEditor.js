
"use client";

import { Globe, Eye, EyeOff, Palette, RotateCcw, Sun, Moon } from "lucide-react";
import { PORTFOLIO_ACCENT_PRESETS } from "@/data/portfolioTemplates";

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
