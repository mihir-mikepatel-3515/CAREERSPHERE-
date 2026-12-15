"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  Globe,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

import {
  getProfileData,
  calculateProfileCompletion,
  canAccessPortfolio,
} from "@/lib/profileManager";

import {
  createPortfolioVersion,
  deletePortfolioVersion,
  duplicatePortfolioVersion,
  getPortfolioCollection,
  getShareablePortfolioUrl,
  publishPublicPortfolio,
  updatePortfolioVersion,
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
  const [portfolios, setPortfolios] = useState([]);
  const [activePortfolioId, setActivePortfolioId] = useState(null);

  const [selectedTemplate, setSelectedTemplate] = useState("developer");
  const [activeFilter, setActiveFilter] = useState("All");
  const [customizations, setCustomizations] = useState(DEFAULT_CUSTOMIZATIONS);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState("");
  const [saveError, setSaveError] = useState("");
  const [publicSlug, setPublicSlug] = useState("");
  const [linkCopied, setLinkCopied] = useState(false);
  const [ready, setReady] = useState(false);

  function loadVersion(item) {
    if (!item) return;
    setActivePortfolioId(item.id);
    setSelectedTemplate(
      PORTFOLIO_TEMPLATES.some((t) => t.id === item.selectedTemplate)
        ? item.selectedTemplate
        : "developer"
    );
    setCustomizations({
      ...DEFAULT_CUSTOMIZATIONS,
      ...(item.customizations || {}),
      title: item.customizations?.title || item.title || "My Professional Portfolio",
    });
    setPublicSlug(item.publicSlug || "");
  }

  function ensurePublishedForVersion(item, profileData) {
    if (!item || !canAccessPortfolio(profileData)) return item;
    const mergedCustomizations = {
      ...DEFAULT_CUSTOMIZATIONS,
      ...(item.customizations || {}),
      title: item.customizations?.title || item.title || "My Professional Portfolio",
    };
    const templateId = PORTFOLIO_TEMPLATES.some((t) => t.id === item.selectedTemplate)
      ? item.selectedTemplate
      : "developer";

    const res = publishPublicPortfolio({
      portfolioId: item.id,
      profile: profileData,
      selectedTemplate: templateId,
      customizations: mergedCustomizations,
    });
    if (res.success) {
      return { ...item, publicSlug: res.slug, publishedAt: res.entry?.publishedAt || item.publishedAt };
    }
    return item;
  }

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) return;

      const approvedProfile = getProfileData();
      setProfile(approvedProfile);
      setCompletion(calculateProfileCompletion(approvedProfile));

      let collection = getPortfolioCollection();
      if (!collection.portfolios || collection.portfolios.length === 0) {
        const created = createPortfolioVersion({
          title: "My Professional Portfolio",
          selectedTemplate: "developer",
          customizations: DEFAULT_CUSTOMIZATIONS,
        });
        collection = created.collection;
      }

      let active =
        collection.portfolios.find((p) => p.id === collection.activePortfolioId) ||
        collection.portfolios[0];

      if (active && canAccessPortfolio(approvedProfile)) {
        active = ensurePublishedForVersion(active, approvedProfile);
        collection = getPortfolioCollection();
      }

      setPortfolios(collection.portfolios);
      loadVersion(active);
      setReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const filteredTemplates = useMemo(() => {
    if (activeFilter === "All") return PORTFOLIO_TEMPLATES;
    return PORTFOLIO_TEMPLATES.filter((item) => item.category === activeFilter);
  }, [activeFilter]);

  function handleSave() {
    if (!activePortfolioId) return;
    setSaving(true);
    setSaveError("");

    updatePortfolioVersion(activePortfolioId, {
      title: customizations.title || "My Professional Portfolio",
      selectedTemplate,
      customizations,
    });

    const pub = publishPublicPortfolio({
      portfolioId: activePortfolioId,
      profile,
      selectedTemplate,
      customizations,
    });
    if (pub.success) {
      setPublicSlug(pub.slug);
    }

    const latest = getPortfolioCollection();
    setPortfolios(latest.portfolios);
    setSaving(false);
    setSavedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
  }

  function handlePublish() {
    setSaveError("");
    const result = publishPublicPortfolio({
      portfolioId: activePortfolioId,
      profile,
      selectedTemplate,
      customizations,
    });

    if (result.success) {
      setPublicSlug(result.slug);
      setSavedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      const next = getPortfolioCollection();
      setPortfolios(next.portfolios);
    } else {
      setSaveError(result.message || "Unable to publish live portfolio link.");
    }
  }

  function handleSwitchVersion(id) {
    const target = portfolios.find((p) => p.id === id);
    if (!target) return;
    updatePortfolioVersion(id, {});
    const synced = ensurePublishedForVersion(target, profile);
    const next = getPortfolioCollection();
    setPortfolios(next.portfolios);
    loadVersion(synced);
    setSavedAt("");
  }

  function handleNewVersion() {
    const { portfolio } = createPortfolioVersion({
      title: `Portfolio ${portfolios.length + 1}`,
      selectedTemplate,
      customizations: {
        ...DEFAULT_CUSTOMIZATIONS,
        title: `Portfolio ${portfolios.length + 1}`,
      },
    });
    const synced = ensurePublishedForVersion(portfolio, profile);
    const next = getPortfolioCollection();
    setPortfolios(next.portfolios);
    loadVersion(synced);
    setSavedAt("Created just now");
  }

  function handleDuplicateVersion() {
    if (!activePortfolioId) return;
    const res = duplicatePortfolioVersion(activePortfolioId);
    if (!res) return;
    const synced = ensurePublishedForVersion(res.portfolio, profile);
    const next = getPortfolioCollection();
    setPortfolios(next.portfolios);
    loadVersion(synced);
  }

  function handleDeleteVersion() {
    if (!activePortfolioId || portfolios.length <= 1) {
      setSaveError("Keep at least one saved portfolio.");
      return;
    }
    if (!window.confirm("Delete this saved portfolio?")) return;
    const next = deletePortfolioVersion(activePortfolioId);
    const active =
      next.portfolios.find((p) => p.id === next.activePortfolioId) ||
      next.portfolios[0];
    const synced = ensurePublishedForVersion(active, profile);
    const latest = getPortfolioCollection();
    setPortfolios(latest.portfolios);
    loadVersion(synced);
  }

  function copyTextSafely(text) {
    if (typeof window === "undefined") return Promise.resolve(false);
    if (navigator.clipboard?.writeText) {
      return navigator.clipboard.writeText(text).then(
        () => true,
        () => fallbackCopy(text)
      );
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand("copy");
      document.body.removeChild(textarea);
      return copied;
    } catch {
      return false;
    }
  }

  function copyLiveUrl(slugToCopy = publicSlug) {
    if (!slugToCopy || typeof window === "undefined") return;
    const url = getShareablePortfolioUrl(
      { slug: slugToCopy, profile, template: selectedTemplate, customizations },
      window.location.origin
    );
    copyTextSafely(url).then((ok) => {
      if (ok) {
        setLinkCopied(true);
        setTimeout(() => setLinkCopied(false), 2200);
      }
    });
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const cleanLiveUrl = publicSlug ? `${origin}/portfolio/${publicSlug}` : "";
  const liveHref = publicSlug
    ? getShareablePortfolioUrl(
        { slug: publicSlug, profile, template: selectedTemplate, customizations },
        ""
      )
    : "";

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
          <h1>Create &amp; publish your live portfolio website</h1>
          <p>
            Choose from {PORTFOLIO_TEMPLATES.length} live-previewed website designs,
            save multiple portfolio versions, and share a live online URL.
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

      {/* Saved Portfolios Selector Bar */}
      <section className="resume-version-bar" aria-label="Saved portfolios">
        <div className="resume-version-select-wrap">
          <label htmlFor="active-portfolio-version">
            Saved Portfolios ({portfolios.length})
          </label>
          <select
            id="active-portfolio-version"
            value={activePortfolioId || ""}
            onChange={(e) => handleSwitchVersion(e.target.value)}
          >
            {portfolios.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title || "Untitled Portfolio"}
              </option>
            ))}
          </select>
        </div>

        <div className="resume-version-actions">
          <button type="button" className="resume-view-button" onClick={handleNewVersion}>
            <Plus size={14} /> New Portfolio
          </button>
          <button type="button" className="resume-view-button" onClick={handleDuplicateVersion}>
            <Copy size={14} /> Duplicate
          </button>
          <button
            type="button"
            className="resume-view-button"
            onClick={handleDeleteVersion}
            disabled={portfolios.length <= 1}
          >
            <Trash2 size={14} /> Delete
          </button>
        </div>
      </section>

      {publicSlug && (
        <section className="cs-pf-live-banner" aria-label="Live online portfolio link">
          <div className="cs-pf-live-info">
            <span className="cs-pf-live-pill">
              <Globe size={14} /> LIVE PORTFOLIO LINK READY
            </span>
            <a
              href={liveHref}
              target="_blank"
              rel="noopener noreferrer"
              className="cs-pf-live-url"
            >
              {cleanLiveUrl}
            </a>
          </div>
          <div className="cs-pf-live-actions">
            <button
              type="button"
              className="cs-studio-secondary"
              onClick={() => copyLiveUrl(publicSlug)}
            >
              <Copy size={14} /> {linkCopied ? "Link Copied!" : "Copy Live Link"}
            </button>
            <a
              href={liveHref}
              target="_blank"
              rel="noopener noreferrer"
              className="cs-studio-primary"
            >
              <ExternalLink size={14} /> Open Live Website
            </a>
          </div>
        </section>
      )}

      <section className="cs-studio-intro">
        <div className="cs-studio-intro-icon">
          <Sparkles size={27} />
        </div>
        <div>
          <h2>Your career identity as a live online website.</h2>
          <p>
            Every design card below previews your actual approved Master Profile.
            Changes here never overwrite your Master Profile.
          </p>
        </div>
      </section>

      <div className="cs-studio-workspace">
        <section className="cs-studio-main-panel">
          <div className="cs-studio-section-heading">
            <div>
              <h2>Choose a portfolio design</h2>
              <p>{PORTFOLIO_TEMPLATES.length} live interactive website designs.</p>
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
            previewProfile={profile}
            customizations={customizations}
            onSelect={(id) => {
              setSelectedTemplate(id);
              if (activePortfolioId) {
                updatePortfolioVersion(activePortfolioId, { selectedTemplate: id });
                const pub = publishPublicPortfolio({
                  portfolioId: activePortfolioId,
                  profile,
                  selectedTemplate: id,
                  customizations,
                });
                if (pub.success) {
                  setPublicSlug(pub.slug);
                }
                const next = getPortfolioCollection();
                setPortfolios(next.portfolios);
              }
            }}
            onPreview={(templateId) => {
              setSelectedTemplate(templateId);
              setPreviewOpen(true);
            }}
          />

          <div className="cs-studio-selected-template">
            <span>Selected design</span>
            <strong>
              {PORTFOLIO_TEMPLATES.find((item) => item.id === selectedTemplate)?.name}
            </strong>
            <button type="button" onClick={() => setPreviewOpen(true)}>
              <Eye size={16} /> Live Website Preview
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
              {saving ? "Saving..." : "Save Portfolio"}
            </button>

            <button
              type="button"
              className="cs-studio-secondary full"
              onClick={handlePublish}
            >
              <Globe size={17} />
              {publicSlug ? "Update Live Website Link" : "Generate Live Website Link"}
            </button>

            {savedAt && (
              <p className="cs-studio-saved-message">
                <CheckCircle2 size={15} /> Saved at {savedAt}
              </p>
            )}

            {saveError && (
              <p className="cs-studio-error-message" role="alert">
                {saveError}
              </p>
            )}

            {publicSlug && (
              <div className="cs-pf-share-box">
                <span>Live Online Website Link</span>
                <a
                  href={liveHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cs-pf-share-url"
                >
                  {cleanLiveUrl}
                </a>
                <div className="cs-pf-share-actions">
                  <button
                    type="button"
                    className="cs-studio-secondary"
                    onClick={() => copyLiveUrl(publicSlug)}
                  >
                    <Copy size={14} /> {linkCopied ? "Link Copied!" : "Copy Online Link"}
                  </button>
                  <a
                    href={liveHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cs-studio-primary"
                  >
                    <ExternalLink size={14} /> Open Live Website
                  </a>
                </div>
              </div>
            )}

            <button
              type="button"
              className="cs-studio-secondary full"
              onClick={() => setPreviewOpen(true)}
            >
              <Eye size={17} /> Live Website Preview
            </button>
          </div>
        </aside>
      </div>

      {previewOpen && (
        <div
          className="cs-studio-modal"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPreviewOpen(false);
          }}
        >
          <div className="cs-studio-modal-dialog">
            <header className="cs-studio-modal-header">
              <div>
                <p className="cs-studio-eyebrow">LIVE PORTFOLIO WEBSITE PREVIEW</p>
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
                onClick={() => {
                  handlePublish();
                  setPreviewOpen(false);
                }}
              >
                <Globe size={16} /> Publish &amp; Get Live Link
              </button>
            </footer>
          </div>
        </div>
      )}
    </main>
  );
}
