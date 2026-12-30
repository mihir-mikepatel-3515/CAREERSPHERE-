"use client";
import VoiceInput from "@/app/components/speech/VoiceInput";
import PortfolioProjects from "./PortfolioProjects";
import TextPolish from "@/app/components/ai/TextPolish";

import { useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Globe, Image as ImageIcon, Layers, Moon, Palette, RotateCcw, Sun, Type } from "lucide-react";
import { PORTFOLIO_ACCENT_PRESETS } from "@/data/portfolioTemplates";
import AIProviderSelector from "@/app/components/ai/AIProviderSelector";

const DEFAULT_SECTIONS = [
  ["about", "About Me"],
  ["experience", "Work Experience"],
  ["education", "Education"],
  ["skills", "Skills"],
  ["projects", "Projects"],
  ["certifications", "Certifications"],
  ["testimonials", "Achievements"],
  ["contact", "Contact Information"],
];

const SECTION_LABELS = Object.fromEntries(DEFAULT_SECTIONS);

export default function PortfolioEditor({
  value = {},
  onChange,
  projects = [],
  initialPanel = "content",
  onAISelectionChange,
  onAIImprove,
  aiLoading = false,
  aiError = "",
  aiSuggestion,
  onAcceptAISuggestion,
  onDiscardAISuggestion,
}) {
  const [mediaError,report]=useState("");
  const [activePanel, setActivePanel] = useState(initialPanel || "content");
  const [selectedProjectKey, setSelectedProjectKey] = useState("");

  function update(field, nextValue) {
    onChange({ ...value, [field]: nextValue });
  }

  const projectOptions = [...projects,...(value.selectedProjects||[])]
    .map((project, index) => ({
      project,
      key: String(project?.id || project?.projectName || project?.name || project?.title || project?.description || project?.projectDescription || index),
      label: project?.projectName || project?.name || project?.title || `Project ${index + 1}`,
    }))
    .filter(({ project }) => project && typeof project === "object");

  const visibleSections = value.visibleSections || DEFAULT_SECTIONS.map(([key]) => key);
  const sectionOrder = Array.isArray(value.sectionOrder) && value.sectionOrder.length
    ? value.sectionOrder
    : DEFAULT_SECTIONS.map(([key]) => key);

  function toggleSection(section) {
    const next = visibleSections.includes(section)
      ? visibleSections.filter((item) => item !== section)
      : [...visibleSections, section];
    update("visibleSections", next);
  }

  function moveSection(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= sectionOrder.length) return;
    const next = [...sectionOrder];
    [next[index], next[target]] = [next[target], next[index]];
    update("sectionOrder", next);
  }

  return (
    <div className="cs-studio-editor">
      <div className="cs-studio-panel-heading">
        <div className="cs-studio-panel-icon">
          <Globe size={20} />
        </div>
        <div>
          <h2>Customize your portfolio</h2>
          <p>Personalize content, appearance, sections, and media without changing your Master Profile.</p>
        </div>
      </div>

      <div className="wx-studio-chips" role="tablist" aria-label="Portfolio editor panels">
        {[
          ["content", "Content"],
          ["projects","Projects"],
          ["appearance", "Appearance"],
          ["sections", "Sections"],
          ["media", "Media"],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activePanel === id}
            className={activePanel === id ? "is-active" : ""}
            onClick={() => setActivePanel(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {activePanel === "projects" && <PortfolioProjects value={value} update={update}/>}
      {activePanel === "content" && (
        <>
          <div className="cs-studio-section-toggles">
            <div className="cs-studio-subheading">
              <strong>AI copy assistant</strong>
            </div>
            <p>Draft profile-grounded portfolio copy. Review and accept suggestions before they change your preview.</p>
            <AIProviderSelector onChange={onAISelectionChange} disabled={aiLoading} />
            {aiError && <p className="resume-ai-error" role="alert">{aiError}</p>}
            {aiSuggestion && (
              <div className="cs-studio-ai-suggestion" aria-live="polite">
                <strong>AI Improvement: {aiSuggestion.label}</strong>
                <div style={{ display: "grid", gap: "6px", margin: "6px 0" }}>
                  <div style={{ padding: "6px 8px", borderRadius: "6px", background: "var(--bg-app)", border: "1px solid var(--border-subtle)" }}>
                    <small style={{ display: "block", fontWeight: 700, color: "var(--text-secondary)" }}>Before</small>
                    <p style={{ margin: "2px 0 0" }}>{aiSuggestion.originalValue || "(Empty)"}</p>
                  </div>
                  <div style={{ padding: "6px 8px", borderRadius: "6px", background: "var(--bg-surface)", border: "1px solid var(--accent-primary)" }}>
                    <small style={{ display: "block", fontWeight: 700, color: "var(--accent-primary)" }}>After</small>
                    <p style={{ margin: "2px 0 0" }}>{aiSuggestion.text}</p>
                  </div>
                </div>
                <small>
                  Generated with {aiSuggestion.provider}
                  {aiSuggestion.fallbackUsed ? " (fallback provider)" : ""}. Review before applying.
                </small>
                <div>
                  <button type="button" className="resume-view-button" onClick={onAcceptAISuggestion}>
                    Apply
                  </button>
                  <button type="button" className="resume-view-button" onClick={onDiscardAISuggestion}>
                    Keep Original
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
            <VoiceInput multiline ariaLabel="Voice Input for portfolio biography">
              <textarea
                id="portfolio-about"
                rows={4}
                value={value.about || ""}
                onChange={(event) => update("about", event.target.value)}
                placeholder="Leave blank to use your approved professional summary"
              />
            </VoiceInput>
                    <TextPolish context="portfolio biography" value={value.about||""} apply={text=>update("about",text)} disabled={aiLoading}/>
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
        </>
      )}

      {activePanel === "appearance" && (
        <>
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
                  className={`wx-accent-dot ${value.accentColor === preset.value ? "is-active" : ""}`}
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

          <label className="cs-studio-field">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Type size={15} /> Typography
            </span>
            <select
              value={value.fontStyle || "sans"}
              onChange={(event) => update("fontStyle", event.target.value)}
            >
              <option value="sans">Modern Sans (Inter / System)</option>
              <option value="serif">Editorial Serif (Georgia / Playfair)</option>
              <option value="mono">Developer Mono (JetBrains / Mono)</option>
            </select>
          </label>

          {Object.entries({navigation:["Default","Top","Side"],projectStyle:["Default","Grid","List"],background:["Default","Plain","Tint","Dots"]}).map(([key,options])=>
            <label key={key} className="cs-studio-field">{{navigation:"Navigation",projectStyle:"Project layout",background:"Background"}[key]}
              <select value={value[key]||"Default"} onChange={e=>update(key,e.target.value)}>{options.map(item=><option key={item}>{item}</option>)}</select>
            </label>)}
          <label className="cs-studio-field">
            <span>Card corner radius</span>
            <select
              value={value.cardRadius || "14px"}
              onChange={(event) => update("cardRadius", event.target.value)}
            >
              <option value="0px">Sharp (0px)</option>
              <option value="14px">Rounded (14px)</option>
              <option value="22px">Soft Pill (22px)</option>
            </select>
          </label>

          <button
            type="button"
            className="cs-studio-toggle-row"
            onClick={() => update("animations", value.animations === false)}
          >
            <span>Subtle scroll &amp; hover transitions</span>
            {value.animations !== false ? <Eye size={17} /> : <EyeOff size={17} />}
          </button>
        </>
      )}

      {activePanel === "sections" && (
        <div className="cs-studio-section-toggles">
          <div className="cs-studio-subheading">
            <Layers size={17} />
            <strong>Show, hide &amp; reorder sections</strong>
          </div>

          <strong>Public contact details</strong>
          {Object.entries({showEmail:"Email",showPhone:"Phone",showLocation:"Location",showSocial:"Social links"}).map(([key,label])=>
            <label key={key}><input type="checkbox" checked={value[key]===true} onChange={e=>update(key,e.target.checked)}/> {label}</label>)}
          {value.showSocial && ["github","linkedin","website"].map(key=><label key={key} className="cs-studio-field">{key} URL
            <input type="url" placeholder="Use profile link" value={value.social?.[key]||""} onChange={e=>update("social",{...value.social,[key]:e.target.value})}/>
          </label>)}
          <label>Custom heading<input value={value.extraTitle||""} onChange={e=>update("extraTitle",e.target.value)}/></label>
          <label>Custom content
            <VoiceInput multiline ariaLabel="Voice Input for custom portfolio content">
              <textarea value={value.extraBody||""} onChange={e=>update("extraBody",e.target.value)}/>
            </VoiceInput>
          </label>
          {sectionOrder.map((key, idx) => {
            const visible = visibleSections.includes(key);
            const label = SECTION_LABELS[key] || key;
            return (
              <div key={key} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <button
                  type="button"
                  className="cs-studio-toggle-row"
                  style={{ flex: 1 }}
                  onClick={() => toggleSection(key)}
                >
                  <span>{label}</span>
                  {visible ? <Eye size={17} /> : <EyeOff size={17} />}
                </button>
                <button
                  type="button"
                  className="resume-view-button"
                  aria-label={`Move ${label} up`}
                  disabled={idx === 0}
                  onClick={() => moveSection(idx, -1)}
                  style={{ padding: "6px 8px" }}
                >
                  <ArrowUp size={14} />
                </button>
                <button
                  type="button"
                  className="resume-view-button"
                  aria-label={`Move ${label} down`}
                  disabled={idx === sectionOrder.length - 1}
                  onClick={() => moveSection(idx, 1)}
                  style={{ padding: "6px 8px" }}
                >
                  <ArrowDown size={14} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {activePanel === "media" && (
        <div className="cs-studio-section-toggles">
          <div className="cs-studio-subheading">
            <ImageIcon size={17} />
            <strong>Profile Photo &amp; Media</strong>
          </div>
          <button
            type="button"
            className="cs-studio-toggle-row"
            aria-pressed={value.showPhoto === true}
            onClick={() => update("showPhoto", value.showPhoto !== true)}
          >
            <span>Show profile photo</span>
            {value.showPhoto === true ? <Eye size={17} /> : <EyeOff size={17} />}
          </button>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <label className="resume-view-button" style={{ cursor: "pointer" }}>
              Change Photo
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                style={{ display: "none" }}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  e.target.value = "";
                  report("");
                  try {
                    if (file.size > 5000000) throw Error("Choose an image smaller than 5 MB.");
                    const image = await createImageBitmap(file);
                    const canvas = document.createElement("canvas");
                    const scale = Math.min(1, 512 / Math.max(image.width, image.height));
                    canvas.width = Math.max(1, Math.round(image.width * scale));
                    canvas.height = Math.max(1, Math.round(image.height * scale));
                    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
                    image.close();
                    const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
                    onChange({ ...value, portfolioPhoto: dataUrl, showPhoto: true });
                  } catch (err) {
                    report(err.message || "Could not load photo.");
                  }
                }}
              />
            </label>
            <button type="button" className="resume-view-button"
              onClick={() => onChange({ ...value, portfolioPhoto: "", showPhoto: true })}>
              Reset to Account Profile Photo
            </button>
            {(value.portfolioPhoto || value.showPhoto === true) && (
              <button
                type="button"
                className="resume-view-button"
                onClick={() => onChange({ ...value, portfolioPhoto: "", showPhoto: false })}
              >
                Remove Photo
              </button>
            )}
          </div>
          <p style={{ fontSize: 12.5, color: "var(--text-secondary)", margin: 0 }}>
            Changes apply only to this portfolio. Publish again to update the public photo.
          </p>
          {mediaError&&<small role="alert">{mediaError}</small>}
          {projectOptions.map(({key,label})=><div key={key}>
            <label>{label} image<input type="file" accept="image/png,image/jpeg,image/webp" onChange={async e=>{
              const file=e.target.files[0];if(!file)return;
              report("");
              try{
                if(file.size>5000000)throw Error("Choose an image smaller than 5 MB.");
                const image=await createImageBitmap(file);
                const canvas=document.createElement("canvas");
                const scale=Math.min(1,780/Math.max(image.width,image.height));
                canvas.width=image.width*scale;canvas.height=image.height*scale;
                canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height);image.close();
                const images={...value.projectImages,[key]:canvas.toDataURL("image/jpeg",.76)};
                if(JSON.stringify(images).length>600000)throw Error("Choose smaller images to keep your portfolio easy to load.");
                update("projectImages",images);
              }catch(err){report(err.message)}
            }}/></label>
            {value.projectImages?.[key]&&<button onClick={()=>update("projectImages",{...value.projectImages,[key]:""})}>Remove image</button>}
          </div>)}
        </div>
      )}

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
            fontStyle: "sans",
            cardRadius: "14px",
            animations: true,
            showPhoto: false,
            sectionOrder: DEFAULT_SECTIONS.map(([key]) => key),
            visibleSections: DEFAULT_SECTIONS.map(([key]) => key),
          })
        }
      >
        <RotateCcw size={16} />
        Reset portfolio customizations
      </button>
    </div>
  );
}
