"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Eye } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import Workflow from "./Workflow";
import HeroDemo from "./HeroDemo";
import { PORTFOLIO_TEMPLATES } from "@/data/portfolioTemplates";
import PortfolioPreviewCard from "@/app/components/portfolio/PortfolioPreviewCard";
import { NEUTRAL_PORTFOLIO_PREVIEW_PROFILE } from "@/data/portfolioPreviewSample";
import v from "./Welcome.module.css";
import { useWebsite } from "@/context/Website";
import Link from "next/link";
import Footer from "@/app/components/layout/Footer";
import { getSampleProfile } from "@/data/templateSamples";
import StudioPaper from "./StudioPaper";
import TemplatePreviewModal from "./TemplatePreviewModal";
import WishlistHeartButton from "@/app/components/wishlist/WishlistHeartButton";
import s from "./Focus.module.css";

import { designs, sample, url } from "./galleryData";

const STYLE_FILTERS = ["All", "ATS-Friendly", "Modern", "Minimal", "Executive", "Creative"];

function matchesStyleFilter(design, filter) {
  if (!filter || filter === "All" || filter === "All Templates") return true;
  if (Array.isArray(design.styleFilters) && design.styleFilters.includes(filter)) return true;
  const cat = design.category || "";
  if (cat === filter) return true;
  if (filter === "ATS-Friendly") {
    return Boolean(design.atsFriendly);
  }
  if (filter === "Modern") {
    return cat === "Modern" || cat === "Technical";
  }
  if (filter === "Minimal" || filter === "Minimalist") {
    return cat === "Minimal" || cat === "Minimalist" || (!design.twoColumn && cat === "Simple");
  }
  if (filter === "Executive") {
    return cat === "Executive" || cat === "Professional";
  }
  if (filter === "Creative") {
    return cat === "Creative" || Boolean(design.twoColumn && cat === "Modern");
  }
  return false;
}

function LazySheet({ design, profile }) {
  const hostRef = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || visible) return undefined;
    if (typeof IntersectionObserver === "undefined") {
      const id = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(id);
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "320px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);

  return (
    <div ref={hostRef} className={v.tplPaperSlot}>
      {visible ? <Sheet design={design} profile={profile} /> : <div className={v.tplPaperSkeleton} aria-hidden="true" />}
    </div>
  );
}

const featuredResumes = new Set([
  "classic-professional", "traditional", "ats-essential", "clean",
  "two-column-ats", "minimal", "creative", "executive",
  "modern-professional", "harvard-classic", "graduate", "technical",
]);

export function Gallery({
  type,
  choose,
  small = false,
  profile,
  selected,
  libraryMode = false,
}) {
  const [previewIdx, setPreviewIdx] = useState(-1);
  const [showLibrary, setShowLibrary] = useState(false);
  const [filter, setFilter] = useState("All");
  const [colors, setColors] = useState({});
  const { hiddenTemplates = [] } = useWebsite();

  const active = designs.filter((d) => !hiddenTemplates.includes(d.id) && (!type || type === d.type));
  const compactLibrary = libraryMode && type === "resume" && active.length > 12;
  const featured = compactLibrary && !showLibrary
    ? active.filter(d => featuredResumes.has(d.id))
    : active;
  if (featured !== active) {
    for (const design of active) {
      if (featured.length >= 12) break;
      if (!featured.includes(design)) featured.push(design);
    }
    const current = active.find(d => d.id === selected);
    if (current && !featured.includes(current)) featured[featured.length - 1] = current;
  }
  const options = small
    ? [...active.filter((d) => d.type === "resume").slice(0, 4), ...active.filter((d) => d.type === "cv").slice(0, 2)]
    : libraryMode
      ? featured
      : active.filter((d) => matchesStyleFilter(d, filter));

  return (
    <>
      {!small && !libraryMode && (
        <div className={v.tplFilterWrap}>
          <div className={s.styleFilterBar} role="group" aria-label="Filter templates by style">
            {STYLE_FILTERS.map((t) => (
              <button
                key={t}
                type="button"
                data-composer-btn="true"
                className={s.styleChip}
                aria-pressed={filter === t}
                onClick={() => setFilter(t)}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className={v.tplGrid}>
        {options.map((d, idx) => {
          const activeAccent = colors[d.id] || d.defaultAccent;
          const design = { ...d, accent: activeAccent };
          const cardProfile = profile?.personalInfo?.fullName
            ? profile
            : getSampleProfile(d.sampleKey);
          const swatches = d.palette || [d.defaultAccent];

          return (
            <article
              key={d.id}
              className={v.tplCard}
              data-selected={selected === d.id ? "true" : undefined}
            >
              <div className={v.tplPreviewBox}>
                <WishlistHeartButton
                  overlay
                  itemType="template"
                  itemId={d.id}
                  title={d.name}
                  subtitle={d.type === "cv" ? "CV Template" : "Resume Template"}
                  meta={{ kind: d.type === "cv" ? "cv" : "resume" }}
                />
                <button
                  type="button"
                  className={v.tplThumbTrigger}
                  onClick={() => setPreviewIdx(idx)}
                  aria-label={`Preview ${d.name} template`}
                >
                  <LazySheet design={design} profile={cardProfile} />
                </button>

                <div className={v.tplHoverActions}>
                  {choose ? (
                    <button
                      type="button"
                      className={v.tplPrimaryCta}
                      onClick={() => choose(d.id, activeAccent)}
                    >
                      Use This Template
                    </button>
                  ) : (
                    <Link className={v.tplPrimaryCta} href={url(design)}>
                      Use This Template
                    </Link>
                  )}
                  <button
                    type="button"
                    className={v.tplPreviewBtn}
                    onClick={() => setPreviewIdx(idx)}
                    aria-label={`Full preview of ${d.name}`}
                  >
                    <Eye size={14} aria-hidden="true" /> Preview
                  </button>
                </div>

                <div className={v.tplBottomBar}>
                  {d.monochrome ? (
                    <span className={v.tplMonoLabel}>Monochrome</span>
                  ) : (
                    <div className={v.tplSwatches} role="group" aria-label={`${d.name} colors`}>
                      {swatches.map((color) => (
                        <button
                          key={color}
                          type="button"
                          className={v.tplSwatch}
                          data-active={activeAccent === color ? "true" : undefined}
                          style={{ background: color }}
                          aria-label={`${d.name} color ${color}`}
                          onClick={() => setColors((prev) => ({ ...prev, [d.id]: color }))}
                        />
                      ))}
                    </div>
                  )}
                  <span className={v.tplFormatBadge}>PDF</span>
                </div>
              </div>

              <div className={v.tplCardFooter}>
                <div className={v.tplCardTitleRow}>
                  <strong>{selected === d.id ? "✓ " : ""}{d.name}</strong>
                  <div className={v.tplMobileActions}>
                    <button type="button" onClick={() => setPreviewIdx(idx)}>Preview</button>
                    {choose ? (
                      <button type="button" onClick={() => choose(d.id, activeAccent)}>Use</button>
                    ) : (
                      <Link href={url(design)}>Use</Link>
                    )}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
        {!options.length && (
          <button
            type="button"
            className={s.line}
            onClick={() => setFilter(libraryMode ? "All Templates" : "All")}
          >
            No matching templates · Clear filter
          </button>
        )}
      </div>

      {compactLibrary && !showLibrary && (
        <button type="button" className={s.line} onClick={() => setShowLibrary(true)}>
          Show all resume templates
        </button>
      )}

      {previewIdx >= 0 && options[previewIdx] && (
        <TemplatePreviewModal
          designs={options}
          index={previewIdx}
          profile={profile}
          colors={colors}
          onSelectColor={(id, col) => setColors((prev) => ({ ...prev, [id]: col }))}
          onNavigate={(nextIdx) => setPreviewIdx(nextIdx)}
          choose={choose}
          urlFor={url}
          onClose={() => setPreviewIdx(-1)}
        />
      )}
    </>
  );
}
const LANDING_FAQS = [
  {
    q: "Is CareerSphere free to use?",
    a: "Yes. You can build your Master Profile, create ATS-ready resumes, academic CVs, and cover letters, publish an online portfolio, and search jobs on CareerSphere without paid plans.",
  },
  {
    q: "How does the Master Profile work?",
    a: "You enter or extract your career details once into your Master Profile and approve every change before saving. Your approved profile then populates your resumes, CVs, cover letters, and portfolio automatically.",
  },
  {
    q: "Are CareerSphere resumes ATS-friendly?",
    a: "CareerSphere formats resumes and CVs with clean semantic headings, selectable text, and structured sections designed for standard Applicant Tracking Systems.",
  },
  {
    q: "Can I download my resume, CV, and cover letter as a PDF?",
    a: "Yes. Once your Master Profile reaches 50% completion, you can export your saved resumes, CVs, and cover letters as downloadable PDF files.",
  },
  {
    q: "Can I publish my own online portfolio?",
    a: "Yes. After reaching 50% Master Profile completion, you can customize your Online Portfolio, publish a shareable link, or download a self-contained HTML copy.",
  },
  {
    q: "How much of my Master Profile must I complete before using the Career Kit?",
    a: "You need at least 50% Master Profile completion to unlock the Resume Builder, Cover Letter Builder, and Online Portfolio. Job search is always open.",
  },
];

const SHOWCASE_RESUME_IDS = [
  "ats-essential",
  "modern-professional",
  "executive",
];

const SHOWCASE_PORTFOLIO_IDS = ["minimal", "editorial", "bento"];

function FaqAccordion() {
  const [openIndex, setOpenIndex] = useState(0);
  return (
    <section className={v.faqSection} aria-labelledby="landing-faq-title">
      <h2 id="landing-faq-title">Frequently Asked Questions</h2>
      <div className={v.faqList}>
        {LANDING_FAQS.map((item, index) => {
          const isOpen = openIndex === index;
          const panelId = `landing-faq-panel-${index}`;
          const btnId = `landing-faq-btn-${index}`;
          return (
            <div key={item.q} className={v.faqItem}>
              <button
                id={btnId}
                type="button"
                className={v.faqTrigger}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIndex(isOpen ? -1 : index)}
              >
                <span>{item.q}</span>
                <ChevronDown
                  size={18}
                  aria-hidden="true"
                  className={isOpen ? v.faqChevronOpen : v.faqChevron}
                />
              </button>
              <div
                id={panelId}
                role="region"
                aria-labelledby={btnId}
                hidden={!isOpen}
                className={v.faqPanel}
              >
                <p>{item.a}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function Landing({ all = false, demos, initialFilter = "resume" }) {
  const { currentUser } = useAuth();
  const buildHref =
    currentUser?.role === "admin"
      ? "/admin/dashboard"
      : currentUser
        ? "/candidate/resume"
        : "/register?next=%2Fcandidate%2Fresume";
  const importHref =
    currentUser?.role === "admin"
      ? "/admin/dashboard"
      : currentUser
        ? "/candidate/dashboard?mode=upload"
        : "/register?next=%2Fcandidate%2Fdashboard%3Fmode%3Dupload";
  const portfolioHref =
    currentUser?.role === "admin"
      ? "/admin/dashboard"
      : currentUser
        ? "/candidate/portfolio"
        : "/register?next=%2Fcandidate%2Fportfolio";
  const [templateFilter, setTemplateFilter] = useState(
    initialFilter === "portfolio" ? "portfolio" : "resume"
  );
  const [homePreview, setHomePreview] = useState(null);
  const showcaseResumes = SHOWCASE_RESUME_IDS.map((id) => designs.find((d) => d.id === id)).filter(Boolean);
  const showcasePortfolios = SHOWCASE_PORTFOLIO_IDS.map((id) => PORTFOLIO_TEMPLATES.find((t) => t.id === id)).filter(Boolean);
  return (
    <div className={s.public}>
      <main className={all ? `${s.wrap} ${v.libraryMain}` : `${s.wrap} ${v.home}`}>
        {all ? (
          <>
            <header className={v.libraryHeader}>
              <h1>
                {templateFilter === "portfolio"
                  ? "Personal Online Portfolio Templates"
                  : "Professional Resume Templates"}
              </h1>
              <p>
                {templateFilter === "portfolio"
                  ? "Responsive website layouts that turn your approved projects and experience into a live portfolio."
                  : "Choose a professional design that matches your career, customize it with your Master Profile, and create a job-ready document in minutes."}
              </p>
            </header>

            <div className={s.filterStack}>
              <div className={s.segmentedControl} role="group" aria-label="Filter templates by type">
                {[
                  ["resume", "Resume"],
                  ["portfolio", "Portfolio"],
                ].map(([key, text]) => (
                  <button
                    key={key}
                    type="button"
                    data-composer-btn="true"
                    className={s.segmentedBtn}
                    aria-pressed={templateFilter === key}
                    onClick={() => setTemplateFilter(key)}
                  >
                    {text}
                  </button>
                ))}
              </div>
            </div>
            {templateFilter === "portfolio" ? (
              <div className={s.gallery + " " + v.samples}>
                {PORTFOLIO_TEMPLATES.map((tpl) => (
                  <PortfolioPreviewCard
                    key={tpl.id}
                    templateId={tpl.id}
                    profile={NEUTRAL_PORTFOLIO_PREVIEW_PROFILE}
                    href={`/candidate/portfolio?template=${encodeURIComponent(tpl.id)}`}
                    ariaLabel={`Use ${tpl.name} portfolio template`}
                  />
                ))}
              </div>
            ) : (
              <Gallery type="resume" libraryMode />
            )}
          </>
        ) : (
          <>
            <Workflow steps={demos} />

            <section className={v.careerKitSection} aria-labelledby="career-kit-title">
              <div className={v.careerKitLeft}>
                <h2 id="career-kit-title">Build a Standout Career Kit in Minutes</h2>
                <p>
                  Create a polished resume, tailored cover letter, and live personal portfolio—all synced effortlessly from one profile.
                </p>
                <div className={s.row}>
                  <Link className={s.primary} href={buildHref}>
                    Build My Resume →
                  </Link>
                  <Link className={s.line} href={importHref}>
                    Import Existing Resume
                  </Link>
                </div>
                <small className={v.trustLine}>✓ Review every AI suggestion　 ✓ Download as PDF</small>
              </div>
              <div className={v.careerKitRight}>
                <HeroDemo />
              </div>
            </section>

            <section className={v.collection} aria-labelledby="resume-showcase-title">
              <div className={v.sectionHead}>
                <h2 id="resume-showcase-title">Pick a Template and Build Your Resume in Minutes</h2>
                <p>Choose an ATS-friendly, modern, or executive layout backed by your Master Profile.</p>
              </div>
              <div className={v.threeColGrid}>
                {showcaseResumes.map((d) => (
                  <article key={d.id} className={v.showcaseCard}>
                    <button
                      type="button"
                      className={v.showcaseThumbBtn}
                      onClick={() => setHomePreview(d)}
                      aria-label={`Preview ${d.name} template`}
                    >
                      <Sheet design={d} profile={sample} />
                    </button>
                    <div className={v.showcaseCardMeta}>
                      <strong>{d.name}</strong>

                    </div>
                  </article>
                ))}
              </div>
              <Link className={v.sectionCta} href="/templates">
                Browse All Resume Templates →
              </Link>
              {homePreview && (
                <Preview design={homePreview} profile={sample} close={() => setHomePreview(null)} />
              )}
            </section>

            <section className={v.portfolioSection} aria-labelledby="portfolio-showcase-title">
              <div className={v.sectionHead}>
                <h2 id="portfolio-showcase-title">Your Resume Deserves Its Own Website</h2>
                <p>
                  Transform your approved career information into a clean, shareable online portfolio without writing code.
                </p>
                <div className={s.row} style={{ justifyContent: "center" }}>
                  <Link className={s.primary} href={portfolioHref}>
                    Create Portfolio →
                  </Link>
                  <Link className={s.line} href="/templates?type=portfolio">
                    Browse Portfolio Templates →
                  </Link>
                </div>
              </div>
              <div className={v.threeColGrid}>
                {showcasePortfolios.map((tpl) => (
                  <div key={tpl.id} className={v.showcaseCard}>
                    <PortfolioPreviewCard
                      templateId={tpl.id}
                      profile={NEUTRAL_PORTFOLIO_PREVIEW_PROFILE}
                      href={`/candidate/portfolio?template=${encodeURIComponent(tpl.id)}`}
                      ariaLabel={`Use ${tpl.name} portfolio template`}
                    />

                  </div>
                ))}
              </div>
            </section>

            <FaqAccordion />
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
export function Sheet({ design, profile = sample }) {
  const ref = useRef(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      entry.target.style.setProperty(
        "--ratio",
        String(entry.contentRect.width / 794),
      ),
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className={v.paper} inert aria-hidden="true">
      <div>
        <StudioPaper thumbnail template={design.id} profile={profile} customization={design.accent?{accentColor:design.accent}:{}} />
      </div>
    </div>
  );
}
export function Preview({ design, profile, close,choose }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog
      closedby="any"
      className={v.dialog}
      ref={ref}
      onClose={close}
      onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
      aria-label={design.name + " preview"}
    >
      <div>
        <strong>{design.name}</strong>
        {choose?<button onClick={()=>choose(design.id,design.accent)}>Use This Template</button>:<Link href={url(design)}>Use Template</Link>}
        <button type="button" className={v.dialogCloseBtn} aria-label="Close" title="Close" onClick={() => ref.current.close()}>
          ×
        </button>
      </div>
      <div style={{overflow:"auto"}}><StudioPaper template={design.id} profile={profile} customization={design.accent?{accentColor:design.accent}:{}} /></div>
    </dialog>
  );
}
