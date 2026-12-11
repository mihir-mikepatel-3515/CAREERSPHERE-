
"use client";

export default function ResumeTemplates({
  templates = [],
  selectedTemplate,
  onSelect,
  onPreview,
}) {
  return (
    <div className="cs-studio-template-grid">
      {templates.map((template) => (
        <article
          key={template.id}
          className={`cs-studio-template-card ${
            selectedTemplate === template.id ? "selected" : ""
          }`}
        >
          <div className={`cs-studio-template-art ${template.id}`}>
            <div className="cs-template-art-head" />
            <div className="cs-template-art-line wide" />
            <div className="cs-template-art-line" />
            <div className="cs-template-art-section" />
            <div className="cs-template-art-line wide" />
            <div className="cs-template-art-line" />
            <div className="cs-template-art-section" />
            <div className="cs-template-art-line wide" />
            <div className="cs-template-art-line" />
          </div>

          <div className="cs-studio-template-info">
            <div>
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
              Preview
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
