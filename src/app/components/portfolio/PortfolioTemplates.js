"use client";

import PortfolioPreview from "./PortfolioPreview";

const LAYOUT_LABELS = {
  developer: "Bento Interactive",
  software: "Bento Interactive",
  data: "Bento Interactive",
  creative: "Split Studio",
  designer: "Split Studio",
  marketing: "Split Studio",
  minimal: "Editorial Minimal",
  elegant: "Editorial Minimal",
  academic: "Editorial Minimal",
  compact: "Editorial Minimal",
  photography: "Visual Showcase",
  bold: "Visual Showcase",
  freelancer: "Visual Showcase",
  student: "Visual Showcase",
};

const FALLBACK_SAMPLE_PROFILE = {
  personalInfo: {
    fullName: "Alex Morgan",
    email: "alex.morgan@example.com",
    location: "Ahmedabad, India",
  },
  professionalHeadline: "Product Designer & Full Stack Engineer",
  professionalSummary:
    "Building clean interfaces and scalable web systems with measurable user impact.",
  projects: [
    {
      id: "sample-p1",
      projectName: "Design System & UI Kit",
      role: "Lead Designer",
      technologies: "React, Figma, CSS",
      description: "Unified modular UI library across 12 product screens.",
    },
    {
      id: "sample-p2",
      projectName: "Analytics Workspace",
      role: "Frontend Engineer",
      technologies: "Next.js, TypeScript",
      description: "Real-time reporting dashboard with fast filter workflows.",
    },
  ],
  technicalSkills: [
    { skillName: "UI Engineering" },
    { skillName: "Next.js" },
    { skillName: "Product Strategy" },
  ],
};

export default function PortfolioTemplates({
  templates = [],
  selectedTemplate,
  previewProfile = null,
  customizations = {},
  onSelect,
  onPreview,
}) {
  const effectiveProfile =
    previewProfile && (previewProfile.personalInfo?.fullName || previewProfile.projects?.length)
      ? previewProfile
      : FALLBACK_SAMPLE_PROFILE;

  return (
    <div className="cs-studio-template-grid cs-portfolio-template-grid">
      {templates.map((template) => (
        <article
          key={template.id}
          className={`cs-studio-template-card ${
            selectedTemplate === template.id ? "selected" : ""
          }`}
        >
          <div className="cs-portfolio-preview-trigger">
            <div
              className="cs-portfolio-miniature-frame"
              inert
              aria-hidden="true"
            >
              <div className="cs-portfolio-miniature-scaler">
                <PortfolioPreview
                  profile={effectiveProfile}
                  template={template.id}
                  customizations={customizations}
                  isMiniature
                />
              </div>
            </div>
            <button
              type="button"
              className="cs-portfolio-preview-overlay"
              onClick={() => onPreview(template.id)}
              aria-label={`Preview ${template.name}`}
            />
          </div>

          <div className="cs-studio-template-info">
            <div>
              <span className="cs-pf-layout-badge">
                {LAYOUT_LABELS[template.id] || "Executive Flagship"}
              </span>
              <h3>{template.name}</h3>
              <p>{template.description}</p>
            </div>
            {selectedTemplate === template.id && (
              <span className="cs-studio-selected-mark">✓</span>
            )}
          </div>

          <div className="cs-studio-template-actions">
            <button type="button" onClick={() => onSelect(template.id)}>
              {selectedTemplate === template.id ? "Selected" : "Use Template"}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => onPreview(template.id)}
            >
              Live Preview
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
