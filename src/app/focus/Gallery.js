"use client";

import { useEffect, useRef, useState } from "react";
import { Eye } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import Workflow from "./Workflow";
import HeroDemo from "./HeroDemo";
import { PORTFOLIO_TEMPLATES } from "@/data/portfolioTemplates";
import PortfolioPreviewCard from "@/app/components/portfolio/PortfolioPreviewCard";
import { NEUTRAL_PORTFOLIO_PREVIEW_PROFILE } from "@/data/portfolioPreviewSample";
import v from "./Welcome.module.css";
import { useWebsite } from "@/context/Website";
import Link from "next/link";
import FaqAccordion from "@/app/components/layout/FaqAccordion";
import ContactSection from "@/app/components/layout/ContactSection";
import Footer from "@/app/components/layout/Footer";
import { getSampleProfile } from "@/data/templateSamples";
import StudioPaper from "./StudioPaper";
import TemplatePreviewModal from "./TemplatePreviewModal";
import WishlistHeartButton from "@/app/components/wishlist/WishlistHeartButton";
import s from "./Focus.module.css";

import { designs, sample, url } from "./galleryData";

const STYLE_FILTERS = ["All", "Single Column", "Two Column", "ATS-Friendly", "Creative"];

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
    return cat === "Creative";
  }
  return false;
}

function LazySheet({ design, profile, order }) {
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
      {visible ? <Sheet design={design} profile={profile} order={order} /> : <div className={v.tplPaperSkeleton} aria-hidden="true" />}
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
  order,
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
          const cardProfile = profile?.personalInfo?.fullName || profile?.professionalHeadline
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
                  <LazySheet design={design} profile={cardProfile} order={order} />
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

                <span className={v.tplNameOverlay}>{selected === d.id ? "✓ " : ""}{d.name}{choose && <small> · {d.category}</small>}</span>
              </div>

              <div className={v.tplMobileActions}>
                <button type="button" onClick={() => setPreviewIdx(idx)}>Preview</button>
                {choose ? (
                  <button type="button" onClick={() => choose(d.id, activeAccent)}>Use</button>
                ) : (
                  <Link href={url(design)}>Use</Link>
                )}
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
          order={order}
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
const SHOWCASE_RESUME_IDS = [
  "single-column",
  "double-column",
  "crest",
];

const SHOWCASE_PORTFOLIO_IDS = ["minimal", "editorial", "bento"];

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
                      style={{ position: "relative" }}
                      onClick={() => setHomePreview(d)}
                      aria-label={`Preview ${d.name} template`}
                    >
                      <Sheet design={d} profile={sample} />
                      <span className={v.tplNameOverlay}>{d.name}</span>
                    </button>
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
            <ContactSection />
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
export function Sheet({ design, profile = sample, order }) {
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
        <StudioPaper thumbnail template={design.id} profile={profile} customization={{order,...(design.accent?{accentColor:design.accent}:{})}} />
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
