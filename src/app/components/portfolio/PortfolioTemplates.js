"use client";

import { resolvePortfolioTemplateId } from "@/data/portfolioTemplates";
import { NEUTRAL_PORTFOLIO_PREVIEW_PROFILE } from "@/data/portfolioPreviewSample";
import PortfolioPreviewCard from "./PortfolioPreviewCard";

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
      : NEUTRAL_PORTFOLIO_PREVIEW_PROFILE;

  const resolvedSelected = resolvePortfolioTemplateId(selectedTemplate);

  return (
    <div className="cs-studio-template-grid cs-portfolio-template-grid">
      {templates.map((template) => (
        <article
          key={template.id}
          className={`cs-studio-template-card ${
            resolvedSelected === template.id ? "selected" : ""
          }`}
        >
          <PortfolioPreviewCard
            templateId={template.id}
            profile={effectiveProfile}
            customizations={customizations}
            selected={resolvedSelected === template.id}
            onClick={() => onPreview(template.id)}
            ariaLabel={`Preview ${template.name}`}
          />

          <div className="cs-studio-template-info">
            <div>
              <span className="cs-pf-layout-badge">
                {template.badge || template.category || "Portfolio Site"}
              </span>
              <h3>{template.name}</h3>
              <p>{template.description}</p>
            </div>
            {resolvedSelected === template.id && (
              <span className="cs-studio-selected-mark">✓</span>
            )}
          </div>

          <div className="cs-studio-template-actions">
            <button type="button" onClick={() => onSelect(template.id)}>
              {resolvedSelected === template.id ? "Selected" : "Use Template"}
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
