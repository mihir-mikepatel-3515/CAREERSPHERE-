"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  Check,
  Code2,
  FileText,
  Globe2,
  GraduationCap,
  Mail,
  MapPin,
  Pause,
  Play,
} from "lucide-react";

const PRODUCTS = [
  { id: "resume", label: "Resume & CV Studio", icon: FileText },
  { id: "cover-letter", label: "Cover Letter Studio", icon: Mail },
  { id: "portfolio", label: "Online Portfolio", icon: Globe2 },
];

const ACCENTS = [
  { name: "Navy", value: "#1e3a8a" },
  { name: "Blue", value: "#2563eb" },
  { name: "Teal", value: "#0f766e" },
  { name: "Violet", value: "#6d28d9" },
];

function ResumePreview() {
  return (
    <article className="cs-home-document cs-home-resume" aria-label="Sample resume document">
      <header className="cs-home-document-header">
        <h3>Taylor Morgan</h3>
        <p>Senior Product Designer</p>
        <div className="cs-home-contact-row">
          <span><Mail size={11} /> taylor.morgan@example.test</span>
          <span><MapPin size={11} /> Ahmedabad, Gujarat</span>
          <span>+91 98765 01432</span>
        </div>
      </header>

      <section>
        <h4>Professional Summary</h4>
        <p>
          Product designer with 7 years of experience creating accessible
          digital products through research and close engineering collaboration.
        </p>
      </section>

      <section>
        <h4>Experience</h4>
        <div className="cs-home-experience">
          <div className="cs-home-document-row">
            <strong>Lead Product Designer</strong><span>2022 — Present</span>
          </div>
          <p className="cs-home-muted">Northstar Digital · Ahmedabad</p>
          <p>Led design-system adoption across four squads and shaped web and mobile workflows.</p>
        </div>
        <div className="cs-home-experience">
          <div className="cs-home-document-row">
            <strong>Product Designer</strong><span>2019 — 2022</span>
          </div>
          <p className="cs-home-muted">Meridian Studio · Ahmedabad</p>
          <p>Designed accessible finance and retail products from research through handoff.</p>
        </div>
      </section>

      <div className="cs-home-resume-columns">
        <section>
          <h4>Education</h4>
          <strong>B.Des, Interaction Design</strong>
          <p className="cs-home-muted">Gujarat University · 2019</p>
        </section>
        <section>
          <h4>Skills</h4>
          <p>Product strategy · Figma · Design systems · User research · Prototyping · Accessibility</p>
        </section>
      </div>
    </article>
  );
}

function CoverLetterPreview() {
  return (
    <article className="cs-home-document cs-home-letter" aria-label="Sample cover letter document">
      <header className="cs-home-letter-header">
        <div>
          <h3>Taylor Morgan</h3>
          <p>Senior Product Designer</p>
        </div>
        <div className="cs-home-letter-contact">
          <span>taylor.morgan@example.test</span>
          <span>Ahmedabad, Gujarat · +91 98765 01432</span>
        </div>
      </header>
      <div className="cs-home-letter-date">18 December 2026</div>
      <div className="cs-home-recipient">
        Hiring Team<br />
        Atlas Health
      </div>
      <p className="cs-home-letter-subject">Re: Senior Product Designer</p>
      <p>Dear Hiring Manager,</p>
      <p>
        I am excited to apply for the Senior Product Designer role at Atlas
        Health. At Northstar Digital, I lead web and mobile design with research
        and engineering teams.
      </p>
      <p>
        At Meridian Studio, I designed accessible finance and retail products
        and strengthened my practice in research and design systems.
      </p>
      <p>
        I would welcome the chance to bring this experience to Atlas Health&apos;s
        care journeys. Thank you for your consideration.
      </p>
      <div className="cs-home-letter-signoff">
        <span>Kind regards,</span>
        <strong>Taylor Morgan</strong>
      </div>
    </article>
  );
}

function PortfolioPreview({ accent }) {
  return (
    <article className="cs-home-portfolio" aria-label="Demonstration portfolio website">
      <div className="cs-home-browser-bar">
        <div className="cs-home-browser-dots" aria-hidden="true"><i /><i /><i /></div>
        <span className="cs-home-browser-address">demo.taylor-morgan.careersphere.test</span>
        <span className="cs-home-demo-label">DEMO · NOT PUBLISHED</span>
      </div>
      <div className="cs-home-portfolio-page" style={{ "--hero-accent": accent }}>
        <nav className="cs-home-portfolio-nav" aria-label="Demonstration portfolio navigation">
          <strong>TM<span>.</span></strong>
          <div><span>About</span><span>Work</span><span>Contact</span></div>
          <span className="cs-home-live-demo"><i /> Demo site</span>
        </nav>
        <div className="cs-home-portfolio-hero">
          <div>
            <span className="cs-home-portfolio-kicker">PRODUCT DESIGN · AHMEDABAD, INDIA</span>
            <h3>Thoughtful digital<br />experiences, made useful.</h3>
            <p>I&apos;m Taylor Morgan, a senior product designer focused on clear and accessible products.</p>
            <span className="cs-home-portfolio-link">Explore selected work <ArrowUpRight size={13} /></span>
          </div>
          <div className="cs-home-portfolio-art" aria-hidden="true">
            <div className="cs-home-art-card cs-home-art-card-one"><span>01</span><i /></div>
            <div className="cs-home-art-card cs-home-art-card-two"><span>02</span><i /></div>
            <div className="cs-home-art-orb" />
          </div>
        </div>
        <section className="cs-home-portfolio-about">
          <div>
            <span className="cs-home-portfolio-kicker">A LITTLE ABOUT ME</span>
            <p>Collaborative by nature, curious by default. I bring product strategy, research, and craft together to solve real user needs.</p>
          </div>
          <div className="cs-home-portfolio-skills">
            <span><Code2 size={12} /> Figma</span>
            <span>Design systems</span>
            <span>Prototyping</span>
            <span>Accessibility</span>
          </div>
        </section>
        <section className="cs-home-projects">
          <div className="cs-home-projects-heading"><strong>Selected work</strong><span>Recent case studies</span></div>
          <div className="cs-home-project-grid">
            <div className="cs-home-project-card">
              <div className="cs-home-project-art cs-home-project-art-health"><span>Care, made clearer</span></div>
              <strong>Patient onboarding</strong><span>Healthcare · UX research</span>
            </div>
            <div className="cs-home-project-card">
              <div className="cs-home-project-art cs-home-project-art-system"><span>Building blocks</span></div>
              <strong>Product design system</strong><span>Systems · Collaboration</span>
            </div>
          </div>
        </section>
        <footer className="cs-home-portfolio-footer">
          <span>Have a thoughtful challenge?</span>
          <span>taylor.morgan@example.test <ArrowUpRight size={12} /></span>
        </footer>
      </div>
    </article>
  );
}

function ActivePreview({ activeId, accent }) {
  if (activeId === "cover-letter") return <CoverLetterPreview />;
  if (activeId === "portfolio") return <PortfolioPreview accent={accent} />;
  return <ResumePreview />;
}

export default function HeroProductShowcase() {
  const showcaseRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [accent, setAccent] = useState(ACCENTS[1].value);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [inViewport, setInViewport] = useState(false);
  const [documentVisible, setDocumentVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const node = showcaseRef.current;
    if (!node) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => setInViewport(entry.isIntersecting),
      { threshold: 0.2 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotionPreference = () => setReducedMotion(mediaQuery.matches);
    const syncDocumentVisibility = () => setDocumentVisible(!document.hidden);
    syncMotionPreference();
    syncDocumentVisibility();
    mediaQuery.addEventListener("change", syncMotionPreference);
    document.addEventListener("visibilitychange", syncDocumentVisibility);
    return () => {
      mediaQuery.removeEventListener("change", syncMotionPreference);
      document.removeEventListener("visibilitychange", syncDocumentVisibility);
    };
  }, []);

  useEffect(() => {
    if (paused || hovered || focused || !inViewport || !documentVisible || reducedMotion) return undefined;
    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % PRODUCTS.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [paused, hovered, focused, inViewport, documentVisible, reducedMotion]);

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % PRODUCTS.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + PRODUCTS.length) % PRODUCTS.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = PRODUCTS.length - 1;
    else return;

    event.preventDefault();
    setActiveIndex(nextIndex);
    document.getElementById(`cs-home-product-tab-${PRODUCTS[nextIndex].id}`)?.focus();
  }

  const activeProduct = PRODUCTS[activeIndex];
  const ActiveIcon = activeProduct.icon;

  return (
    <div
      className="cs-home-product-showcase"
      ref={showcaseRef}
      style={{ "--hero-accent": accent }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <div className="cs-home-showcase-toolbar">
        <div className="cs-home-product-tabs" role="tablist" aria-label="CareerSphere product previews">
          {PRODUCTS.map((product, index) => {
            const Icon = product.icon;
            const selected = index === activeIndex;
            return (
              <button
                key={product.id}
                id={`cs-home-product-tab-${product.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls="cs-home-product-panel"
                tabIndex={selected ? 0 : -1}
                className={selected ? "is-active" : ""}
                onClick={() => setActiveIndex(index)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                <Icon size={14} aria-hidden="true" />
                <span>{product.label}</span>
              </button>
            );
          })}
        </div>
        <div className="cs-home-showcase-controls">
          <div className="cs-home-accent-swatches" role="group" aria-label="Preview accent color">
            {ACCENTS.map((item) => (
              <button
                key={item.value}
                type="button"
                aria-label={`Use ${item.name} accent`}
                aria-pressed={accent === item.value}
                className={accent === item.value ? "is-active" : ""}
                style={{ "--swatch-color": item.value }}
                onClick={() => setAccent(item.value)}
              >
                <span />
              </button>
            ))}
          </div>
          <button
            type="button"
            className="cs-home-showcase-play"
            aria-label={paused ? "Play automatic product preview" : "Pause automatic product preview"}
            aria-pressed={paused}
            title={paused ? "Play automatic preview" : "Pause automatic preview"}
            onClick={() => setPaused((value) => !value)}
          >
            {paused ? <Play size={14} fill="currentColor" /> : <Pause size={14} />}
          </button>
        </div>
      </div>

      <div className="cs-home-preview-stage">
        <div
          id="cs-home-product-panel"
          key={activeProduct.id}
          className={`cs-home-preview-panel cs-home-preview-${activeProduct.id}`}
          role="tabpanel"
          aria-labelledby={`cs-home-product-tab-${activeProduct.id}`}
          aria-label={`${activeProduct.label} demonstration`}
          tabIndex={0}
        >
          <ActivePreview activeId={activeProduct.id} accent={accent} />
        </div>
      </div>

      <div className="cs-home-showcase-caption" aria-hidden="true">
        <span><ActiveIcon size={13} /> {activeProduct.label}</span>
        <span><Check size={12} /> One career profile, connected across CareerSphere</span>
      </div>
    </div>
  );
}
