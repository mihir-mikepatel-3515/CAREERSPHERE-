
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  Eye,
  Globe,
  Save,
  Sparkles,
  X,
} from "lucide-react";

import {
  getProfileData,
  calculateProfileCompletion,
  canAccessPortfolio,
} from "@/lib/profileManager";

import {
  getPortfolioDraft,
  savePortfolioDraft,
} from "@/services/portfolioService";

import {
  PORTFOLIO_TEMPLATES,
  PORTFOLIO_TEMPLATE_FILTERS,
} from "@/data/portfolioTemplates";

import PortfolioEditor from "@/app/components/portfolio/PortfolioEditor";
import PortfolioPreview from "@/app/components/portfolio/PortfolioPreview";
import PortfolioTemplates from "@/app/components/portfolio/PortfolioTemplates";

const DEFAULT_CUSTOMIZATIONS = {
  title: "My Professional Portfolio",
  tagline: "",
  about: "",
  featuredProjects: "",
  visibleSections: [
    "about",
    "experience",
    "education",
    "skills",
    "projects",
    "certifications",
    "contact",
  ],
};

export default function PortfolioPage() {
  const [profile, setProfile] = useState(null);
  const [completion, setCompletion] = useState(0);
  const [selectedTemplate, setSelectedTemplate] = useState("developer");
  const [activeFilter, setActiveFilter] = useState("All");
  const [customizations, setCustomizations] = useState(DEFAULT_CUSTOMIZATIONS);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) return;

      const approvedProfile = getProfileData();

      setProfile(approvedProfile);
      setCompletion(calculateProfileCompletion(approvedProfile));

      const draft = getPortfolioDraft();

      if (draft) {
        if (PORTFOLIO_TEMPLATES.some((item) => item.id === draft.selectedTemplate)) {
          setSelectedTemplate(draft.selectedTemplate);
        }

        if (draft.customizations) {
          setCustomizations({
            ...DEFAULT_CUSTOMIZATIONS,
            ...draft.customizations,
          });
        }
      }

      setReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const filteredTemplates = useMemo(() => {
    if (activeFilter === "All") return PORTFOLIO_TEMPLATES;

    return PORTFOLIO_TEMPLATES.filter(
      (item) => item.category === activeFilter
    );
  }, [activeFilter]);

  function handleSave() {
    setSaving(true);

    const result = savePortfolioDraft({
      selectedTemplate,
      customizations,
      profileUpdatedAt: profile?.updatedAt || null,
    });

    setSaving(false);

    if (result.success) {
      setSavedAt(new Date().toLocaleTimeString());
    }
  }

  function handlePrint() {
    window.print();
  }

  if (!ready) {
    return <main className="cs-studio-page">Loading Portfolio Studio...</main>;
  }

  if (!canAccessPortfolio(profile)) {
    return (
      <main className="cs-studio-page">
        <section className="cs-studio-locked">
          <Globe size={38} />
          <p className="cs-studio-eyebrow">PORTFOLIO STUDIO</p>
          <h1>Complete your profile to unlock your portfolio</h1>
         <p>
  Your approved profile is currently {completion}% complete.
  You need 80% to access Portfolio Studio.
</p>


          <div className="cs-studio-progress">
            <span style={{ width: `${completion}%` }} />
          </div>
          <Link href="/candidate/profile" className="cs-studio-primary">
            Complete Master Profile <ArrowRight size={17} />
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="cs-studio-page">
      <header className="cs-studio-header">
        <div>
          <p className="cs-studio-eyebrow">CAREERSPHERE · PORTFOLIO STUDIO</p>
          <h1>Create your professional portfolio</h1>
          <p>
            Present your approved career profile, projects and professional
            achievements in one place.
          </p>
        </div>

        <div className="cs-studio-header-actions">
          <span className="cs-studio-completion">
            <CheckCircle2 size={16} />
            Profile {completion}% complete
          </span>
          <Link href="/candidate/dashboard" className="cs-studio-back">
            <ArrowLeft size={16} /> Dashboard
          </Link>
        </div>
      </header>

      <section className="cs-studio-intro">
        <div className="cs-studio-intro-icon">
          <Sparkles size={27} />
        </div>
        <div>
          <h2>Your professional identity, presented online.</h2>
          <p>
            Select a design, customize the content and preview your portfolio.
            Changes here do not modify your Master Profile.
          </p>
        </div>
      </section>

      <div className="cs-studio-workspace">
        <section className="cs-studio-main-panel">
          <div className="cs-studio-section-heading">
            <div>
              <h2>Choose a portfolio template</h2>
              <p>20 designs for different professional identities.</p>
            </div>
            <span>{filteredTemplates.length} templates</span>
          </div>

          <div className="cs-studio-filters">
            {PORTFOLIO_TEMPLATE_FILTERS.map((filter) => (
              <button
                key={filter}
                type="button"
                className={activeFilter === filter ? "active" : ""}
                onClick={() => setActiveFilter(filter)}
              >
                {filter}
              </button>
            ))}
          </div>

          <PortfolioTemplates
            templates={filteredTemplates}
            selectedTemplate={selectedTemplate}
            onSelect={setSelectedTemplate}
            onPreview={(templateId) => {
              setSelectedTemplate(templateId);
              setPreviewOpen(true);
            }}
          />

          <div className="cs-studio-selected-template">
            <span>Selected template</span>
            <strong>
              {PORTFOLIO_TEMPLATES.find((item) => item.id === selectedTemplate)?.name}
            </strong>
            <button type="button" onClick={() => setPreviewOpen(true)}>
              <Eye size={16} /> Preview portfolio
            </button>
          </div>
        </section>

        <aside className="cs-studio-side-panel">
          <PortfolioEditor
            value={customizations}
            onChange={setCustomizations}
          />

          <div className="cs-studio-save-panel">
            <button
              type="button"
              className="cs-studio-primary full"
              onClick={handleSave}
              disabled={saving}
            >
              <Save size={17} />
              {saving ? "Saving..." : "Save Portfolio Draft"}
            </button>

            {savedAt && (
              <p className="cs-studio-saved-message">
                <CheckCircle2 size={15} /> Saved at {savedAt}
              </p>
            )}

            <button
              type="button"
              className="cs-studio-secondary full"
              onClick={() => setPreviewOpen(true)}
            >
              <Eye size={17} /> Preview Portfolio
            </button>
          </div>
        </aside>
      </div>

      {previewOpen && (
        <div className="cs-studio-modal">
          <div className="cs-studio-modal-dialog">
            <header className="cs-studio-modal-header">
              <div>
                <p className="cs-studio-eyebrow">LIVE PORTFOLIO PREVIEW</p>
                <h2>
                  {PORTFOLIO_TEMPLATES.find((item) => item.id === selectedTemplate)?.name}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                aria-label="Close preview"
              >
                <X size={22} />
              </button>
            </header>

            <div className="cs-studio-document-wrap">
              <PortfolioPreview
                profile={profile}
                template={selectedTemplate}
                customizations={customizations}
              />
            </div>

            <footer className="cs-studio-modal-footer">
              <button
                type="button"
                className="cs-studio-secondary"
                onClick={() => setPreviewOpen(false)}
              >
                Close
              </button>
              <button
                type="button"
                className="cs-studio-primary"
                onClick={handlePrint}
              >
                <Download size={17} /> Print / Save as PDF
              </button>
            </footer>
          </div>
        </div>
      )}

      <div className="cs-portfolio-publishing-note">
        <Globe size={18} />
        <div>
          <strong>Public portfolio publishing is the next connection.</strong>
          <p>
            This version saves a private draft in your browser. A unique public
            URL, publishing controls and visitor analytics require backend
            storage and hosting integration.
          </p>
        </div>
      </div>
    </main>
  );
}
