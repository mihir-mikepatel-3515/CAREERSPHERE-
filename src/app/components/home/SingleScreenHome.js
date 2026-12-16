"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileText,
  Globe,
  Layers,
  LogIn,
  Mail,
  Search,
  Sparkles,
  Target,
  UserPlus,
  Zap,
} from "lucide-react";

import { RESUME_TEMPLATES } from "@/data/resumeTemplates";
import { RESUME_EXAMPLES } from "@/data/examplesData";
import { useAuth } from "@/context/AuthContext";
import Footer from "@/app/components/layout/Footer";
import ResumeDocumentView from "@/app/components/resume/ResumeDocumentView";

const HERO_SLIDES = [
  {
    id: "enhancv-double-contour",
    label: "Contour Split",
    accent: "#1e3a8a",
  },
  {
    id: "enhancv-executive-navy-sidebar",
    label: "Executive Navy",
    accent: "#2563eb",
  },
  {
    id: "enhancv-modern-cyan-banner",
    label: "Sky Banner",
    accent: "#0284c7",
  },
];

const MARQUEE_COMPANIES = [
  "Northstar Tech",
  "Meridian Systems",
  "Atlas Health",
  "Vertex Financial",
  "Crestline Ops",
  "CloudScale Labs",
  "Aether Design",
  "Summit Logistics",
];

const VALUE_FEATURES = [
  {
    icon: Sparkles,
    title: "Master Profile + AI Review",
    text: "Paste career notes or upload an existing CV. Every extracted fact enters review first so AI never invents experience.",
  },
  {
    icon: Layers,
    title: "All ATS-Aware Templates",
    text: "Switch cleanly between chronological, two-column, executive, technical, and minimal layouts without losing content.",
  },
  {
    icon: Target,
    title: "Instant Job Tailoring",
    text: "Target specific job descriptions using verified skills and export independent resume versions for each application.",
  },
  {
    icon: Mail,
    title: "Matching Cover Letters",
    text: "Craft role-specific cover letters grounded in your Master Profile with synchronized colors and typography.",
  },
  {
    icon: Globe,
    title: "All Live Portfolio Designs",
    text: "Generate an instant shareable online portfolio website featuring animated Swiss, Minimal, Creative, and Bento designs.",
  },
  {
    icon: BriefcaseBusiness,
    title: "Job Search & Kanban Tracker",
    text: "Discover roles across India and worldwide, save jobs, inspect ATS match scores, and track applications by stage.",
  },
];

const PARALLAX_HIGHLIGHTS = [
  {
    kicker: "HUMAN-APPROVED ACCURACY",
    title: "Your Master Career Profile stays the single source of truth",
    text: "Unlike generic generators that silently overwrite data or invent bullet points, CareerSphere routes AI & PDF/DOCX extraction through a clear approval panel.",
    cta: "Open Master Profile",
    href: "/candidate/profile",
    tone: "violet",
    highlights: ["Pre-populated manual edits", "Record recovery history", "Live completion milestones"],
  },
  {
    kicker: "SPLIT-SCREEN LIVE STUDIO",
    title: "Customize typography, accents, sections & export A4 PDFs",
    text: "Edit every section side-by-side next to an instant live A4 or US Letter preview, toggle individual records, and print crisp single or multi-page PDFs.",
    cta: "Try Resume Studio",
    href: "/templates",
    tone: "coral",
    highlights: ["A4 & US Letter support", "Word (.doc) & Print PDF", "Unlimited saved resume versions"],
  },
];

const REVIEW_QUOTES = [
  {
    source: "Product & Ops",
    quote: "Having one Master Profile saved hours—every tailored resume kept my exact dates, metrics, and projects aligned.",
    author: "Riya Desai · Operations Supervisor",
  },
  {
    source: "Frontend Engineering",
    quote: "Nothing updated my CV without approval. Switching across clean templates and exporting A4 PDFs worked right away.",
    author: "Arjun Mehta · UI Engineer",
  },
  {
    source: "Business Analytics",
    quote: "Matching cover letters and live online portfolio links gave my applications a cohesive look on desktop and mobile.",
    author: "Neha Kapoor · Business Analyst",
  },
];

const FAQS = [
  {
    q: "Does AI overwrite my Master Career Profile automatically?",
    a: "No. Every suggestion extracted from pasted text or uploaded PDF/DOCX CVs enters your Review Panel so you can clarify, approve, or reject individual fields.",
  },
  {
    q: "Can I create multiple resume versions without changing my saved profile?",
    a: "Yes. Resume Studio maintains independent saved versions for different jobs, companies, or formats without altering other resumes or your Master Profile.",
  },
  {
    q: "When do Resume Studio and Portfolio Studio unlock?",
    a: "Resume Studio unlocks at 60% approved Master Profile completion, and Portfolio Studio unlocks at 80% completion (configurable in the Admin Panel).",
  },
  {
    q: "Which export formats are supported right now?",
    a: "You can print/save crisp A4 & Letter PDFs, export plain-text (.txt), download Word-compatible (.doc) files, and share live online portfolio links.",
  },
  {
    q: "Where do candidates and admins sign in?",
    a: "Candidates register or sign in at /register and /login. Demo administrators can manage jobs, categories, users, and thresholds via the Admin Portal (/admin/login).",
  },
];

const HOME_DEMO_PROFILE = {
  personalInfo: {
    fullName: "Alex Morgan",
    email: "alex.morgan@example.com",
    mobile: "+91 98765 43210",
    location: "Bengaluru / Remote",
  },
  professionalHeadline: "Senior Product & Operations Lead",
  professionalSummary:
    "Structured product operations specialist with 6+ years streamlining cross-functional workflows and scalable delivery.",
  workExperience: [
    {
      id: "home-exp-1",
      jobTitle: "Operations Lead",
      company: "Northstar Systems",
      startDate: "2021",
      isCurrent: true,
      description: "Standardized KPI reporting and raised on-time release delivery to 98%.",
    },
    {
      id: "home-exp-2",
      jobTitle: "Process Analyst",
      company: "Meridian Group",
      startDate: "2019",
      endDate: "2021",
      description: "Automated weekly ops dashboards across 4 regional product squads.",
    },
  ],
  education: [
    {
      id: "home-edu-1",
      degree: "MBA in Operations Management",
      institution: "Gujarat University",
      graduationYear: "2019",
    },
  ],
};

export default function SingleScreenHome() {
  const { currentUser } = useAuth();

  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [heroAccent, setHeroAccent] = useState("#2563eb");
  const [templateDotIdx, setTemplateDotIdx] = useState(0);
  const [selectedExampleSlug, setSelectedExampleSlug] = useState(
    RESUME_EXAMPLES[0]?.slug || ""
  );
  const [openFaqIndex, setOpenFaqIndex] = useState(0);

  const templateRailRef = useRef(null);

  // Smooth hero card slide rotation
  useEffect(() => {
    const timer = window.setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, []);

  const previewTemplates = useMemo(() => RESUME_TEMPLATES.slice(0, 10), []);
  const selectedExample = useMemo(
    () =>
      RESUME_EXAMPLES.find((ex) => ex.slug === selectedExampleSlug) ||
      RESUME_EXAMPLES[0],
    [selectedExampleSlug]
  );

  const activeExampleProfile = useMemo(() => {
    if (!selectedExample) return HOME_DEMO_PROFILE;
    return {
      personalInfo: {
        fullName: "Sample Candidate",
        email: "candidate@careersphere.local",
        mobile: "+91 98765 43210",
        location: "India / Remote",
      },
      professionalHeadline: selectedExample.headline,
      professionalSummary: selectedExample.summary,
      workExperience: (selectedExample.sampleExperience || []).map((item, idx) => ({
        id: `home-ex-${idx}`,
        jobTitle: item.jobTitle,
        company: item.company,
        startDate: item.dates?.split("–")[0]?.trim() || "2022",
        endDate: item.dates?.split("–")[1]?.trim() || "Present",
        description: item.description,
      })),
      education: HOME_DEMO_PROFILE.education,
    };
  }, [selectedExample]);

  function scrollTemplateRail(direction) {
    const nextDot =
      (templateDotIdx + direction + previewTemplates.length) %
      previewTemplates.length;
    setTemplateDotIdx(nextDot);
    templateRailRef.current?.scrollBy({
      left: direction * 290,
      behavior: "smooth",
    });
  }

  function jumpToTemplateDot(index) {
    setTemplateDotIdx(index);
    if (!templateRailRef.current) return;
    templateRailRef.current.scrollTo({
      left: index * 250,
      behavior: "smooth",
    });
  }

  const activeHeroSlide = HERO_SLIDES[heroSlideIdx] || HERO_SLIDES[0];

  return (
    <>
      <main className="rb-home">
        {/* 1. HERO SECTION (ResumeBuilder 2-col split: Live Interactive Preview Left + Copy/Stats/Marquee Right) */}
        <section className="rb-hero-section">
          <div className="rb-container rb-hero-grid">
            {/* Left: Layered interactive resume builder preview card with floating geometric backdrop */}
            <div className="rb-hero-visual">
              <div className="rb-hero-blob rb-hero-blob-one" aria-hidden="true" />
              <div className="rb-hero-blob rb-hero-blob-two" aria-hidden="true" />

              <div className="rb-hero-preview-frame">
                <div className="rb-hero-overlay-bar">
                  <div className="rb-hero-slide-pills" role="tablist" aria-label="Preview template style">
                    {HERO_SLIDES.map((slide, idx) => (
                      <button
                        key={slide.id}
                        type="button"
                        role="tab"
                        aria-selected={heroSlideIdx === idx}
                        className={heroSlideIdx === idx ? "is-active" : ""}
                        onClick={() => {
                          setHeroSlideIdx(idx);
                          setHeroAccent(slide.accent);
                        }}
                      >
                        {slide.label}
                      </button>
                    ))}
                  </div>

                  <div className="rb-hero-swatches" aria-label="Accent color preview">
                    {["#1e3a8a", "#2563eb", "#0284c7", "#0ea5e9"].map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Use accent ${hex}`}
                        className={`rb-swatch ${heroAccent === hex ? "is-active" : ""}`}
                        style={{ backgroundColor: hex }}
                        onClick={() => setHeroAccent(hex)}
                      />
                    ))}
                  </div>
                </div>

                <div className="rb-hero-paper-stage" key={`${activeHeroSlide.id}-${heroAccent}`}>
                  <div className="rb-hero-paper-scaler">
                    <ResumeDocumentView
                      template={activeHeroSlide.id}
                      profile={HOME_DEMO_PROFILE}
                      customization={{
                        headline: HOME_DEMO_PROFILE.professionalHeadline,
                        summary: HOME_DEMO_PROFILE.professionalSummary,
                        skills: "Operations Strategy, Process Automation, KPI Reporting, Stakeholder Alignment",
                        accentColor: heroAccent,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Copy, Dual CTA, Purple Stats & Hiring Marquee */}
            <div className="rb-hero-copy">
              <span className="rb-eyebrow">
                <Sparkles size={13} /> CAREERSPHERE AI RESUME &amp; CAREER STUDIO
              </span>

              <h1>
                The Smarter Online <span>Resume Builder</span>
              </h1>

              <p className="rb-hero-sub">
                Build a verified Master Career Profile, tailor ATS-aware resumes in minutes,
                match cover letters automatically, and launch your live portfolio website.
              </p>

              <div className="rb-hero-ctas">
                {currentUser ? (
                  <>
                    <Link href="/candidate/dashboard" className="rb-btn-gradient">
                      <Sparkles size={16} /> Open User Dashboard
                    </Link>
                    <Link href="/candidate/resume" className="rb-btn-outline">
                      <FileText size={16} /> Resume Builder
                    </Link>
                  </>
                ) : (
                  <>
                    <Link href="/register" className="rb-btn-gradient">
                      <UserPlus size={16} /> Create My Resume Now
                    </Link>
                    <Link href="/login" className="rb-btn-outline">
                      <LogIn size={16} /> Sign In / Account
                    </Link>
                  </>
                )}
              </div>

              <div className="rb-hero-stats">
                <div className="rb-stat-item">
                  <strong>All ATS Formats</strong>
                  <span>Customizable resume layouts</span>
                </div>
                <div className="rb-stat-divider" aria-hidden="true" />
                <div className="rb-stat-item">
                  <strong>Live Websites</strong>
                  <span>Animated portfolio designs</span>
                </div>
                <div className="rb-stat-divider" aria-hidden="true" />
                <div className="rb-stat-item">
                  <strong>Global &amp; India</strong>
                  <span>Live job search &amp; apply</span>
                </div>
              </div>

              <div className="rb-marquee-wrap">
                <p className="rb-marquee-label">
                  Designed for candidates applying to leading teams worldwide:
                </p>
                <div className="rb-marquee-viewport" aria-hidden="true">
                  <div className="rb-marquee-track">
                    {[...MARQUEE_COMPANIES, ...MARQUEE_COMPANIES].map((name, idx) => (
                      <span className="rb-marquee-logo" key={`${name}-${idx}`}>
                        {name}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. QUICK JOB SEARCH STRIP */}
        <section className="rb-search-band">
          <div className="rb-container">
            <form className="rb-search-form" action="/jobs" method="GET">
              <div className="rb-search-input">
                <Search size={16} />
                <input
                  type="search"
                  name="keyword"
                  placeholder="Job title, skill, or company..."
                  aria-label="Search job keyword"
                />
              </div>
              <div className="rb-search-input">
                <Compass size={16} />
                <input
                  type="text"
                  name="location"
                  placeholder="City, India, or Remote..."
                  aria-label="Search location"
                />
              </div>
              <button type="submit" className="rb-btn-gradient">
                Find Jobs <ArrowRight size={15} />
              </button>
            </form>
          </div>
        </section>

        {/* 3. TEMPLATE CAROUSEL SHOWCASE (Ambient purple radial glow + live ResumeDocumentView cards) */}
        <section id="home-templates" className="rb-section rb-template-showcase">
          <div className="rb-container">
            <div className="rb-section-center-head">
              <h2>
                Pick From All ATS-Friendly Resume Templates
              </h2>
              <p>
                Preview real resume designs powered by CareerSphere’s layout engine. Switch templates anytime without losing your saved data.
              </p>
            </div>
          </div>

          <div className="rb-carousel-stage">
            <div className="rb-carousel-glow" aria-hidden="true" />
            <div className="rb-carousel-track" ref={templateRailRef}>
              {previewTemplates.map((tpl) => (
                <Link
                  href={`/templates/${tpl.id}`}
                  key={tpl.id}
                  className="rb-template-slide"
                >
                  <div className="rb-template-thumb">
                    <div className="resume-miniature-scaler">
                      <ResumeDocumentView
                        template={tpl.id}
                        profile={HOME_DEMO_PROFILE}
                        customization={{
                          headline: HOME_DEMO_PROFILE.professionalHeadline,
                          summary: HOME_DEMO_PROFILE.professionalSummary,
                          skills: "Leadership, Process Improvement, Reporting",
                        }}
                      />
                    </div>
                  </div>
                  <div className="rb-template-slide-meta">
                    <span>{tpl.category}</span>
                    <strong>{tpl.name}</strong>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div className="rb-carousel-controls">
            <button
              type="button"
              className="rb-arrow-btn"
              aria-label="Previous templates"
              onClick={() => scrollTemplateRail(-1)}
            >
              <ChevronLeft size={18} />
            </button>

            <div className="rb-dots" role="tablist" aria-label="Template slides">
              {previewTemplates.map((tpl, idx) => (
                <button
                  key={tpl.id}
                  type="button"
                  aria-label={`Show template ${idx + 1}`}
                  className={`rb-dot ${templateDotIdx === idx ? "is-active" : ""}`}
                  onClick={() => jumpToTemplateDot(idx)}
                />
              ))}
            </div>

            <button
              type="button"
              className="rb-arrow-btn"
              aria-label="Next templates"
              onClick={() => scrollTemplateRail(1)}
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="rb-center-cta">
            <Link href="/templates" className="rb-btn-outline">
              See All Resume Templates <ArrowRight size={15} />
            </Link>
          </div>
        </section>

        {/* 4. 6-CARD VALUE GRID */}
        <section className="rb-section rb-section-soft">
          <div className="rb-container">
            <div className="rb-section-center-head">
              <h2>Everything you need to land your next opportunity faster</h2>
              <p>Built around one verified career profile so every studio stays accurate and synced.</p>
            </div>

            <div className="rb-value-grid">
              {VALUE_FEATURES.map((item) => {
                const Icon = item.icon;
                return (
                  <article className="rb-value-card" key={item.title}>
                    <div className="rb-value-icon">
                      <Icon size={20} />
                    </div>
                    <h3>{item.title}</h3>
                    <p>{item.text}</p>
                  </article>
                );
              })}
            </div>

            <div className="rb-center-cta">
              <Link href="/register" className="rb-btn-gradient">
                Build My Resume Now <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </section>

        {/* 5. PARALLAX / FEATURE SPLIT BLOCKS */}
        <section className="rb-section">
          <div className="rb-container rb-parallax-stack">
            {PARALLAX_HIGHLIGHTS.map((block, index) => (
              <div
                className={`rb-feature-split ${index % 2 === 1 ? "is-reversed" : ""}`}
                key={block.title}
              >
                <div className="rb-feature-copy">
                  <span className="rb-eyebrow">{block.kicker}</span>
                  <h2>{block.title}</h2>
                  <p>{block.text}</p>
                  <ul className="rb-feature-list">
                    {block.highlights.map((pt) => (
                      <li key={pt}>
                        <CheckCircle2 size={15} /> {pt}
                      </li>
                    ))}
                  </ul>
                  <Link href={block.href} className="rb-btn-outline">
                    {block.cta} <ArrowRight size={15} />
                  </Link>
                </div>

                <div className={`rb-feature-visual is-${block.tone}`}>
                  <div className="rb-feature-float-card">
                    <div className="rb-float-head">
                      <Zap size={16} />
                      <span>CareerSphere Interactive Workflow</span>
                    </div>
                    <div className="rb-float-rows">
                      <div>
                        <strong>Step 1 · Parse &amp; Review</strong>
                        <span>Verify extracted career suggestions cleanly</span>
                      </div>
                      <div>
                        <strong>Step 2 · Customize Live</strong>
                        <span>Fonts, colors, sections &amp; A4 layout</span>
                      </div>
                      <div>
                        <strong>Step 3 · Share or Export</strong>
                        <span>Print PDF, Word (.doc) &amp; live web URL</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 6. INTERACTIVE RESUME EXAMPLES EXPLORER (2-Col Frosted Sidebar + Live Full Preview) */}
        <section id="home-examples" className="rb-section rb-section-soft">
          <div className="rb-container">
            <div className="rb-section-center-head">
              <h2>Get Inspired by Real CareerSphere Resume Examples</h2>
              <p>Select any role on the left to inspect its structured layout, summary, and skills right away.</p>
            </div>

            <div className="rb-examples-explorer">
              <div className="rb-examples-list" role="tablist" aria-label="Sample industries">
                {RESUME_EXAMPLES.slice(0, 8).map((ex) => {
                  const active = ex.slug === selectedExample?.slug;
                  return (
                    <button
                      key={ex.slug}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`rb-example-item ${active ? "is-active" : ""}`}
                      onClick={() => setSelectedExampleSlug(ex.slug)}
                    >
                      <strong>{ex.title}</strong>
                      <span>{ex.industry}</span>
                    </button>
                  );
                })}
              </div>

              <div className="rb-examples-preview-pane">
                <div className="rb-examples-preview-head">
                  <div>
                    <span className="rb-eyebrow">{selectedExample?.industry}</span>
                    <h3>{selectedExample?.title}</h3>
                  </div>
                  {selectedExample && (
                    <Link
                      href={`/resume-examples/${selectedExample.slug}`}
                      className="rb-btn-outline"
                    >
                      Inspect Full Example <ArrowRight size={14} />
                    </Link>
                  )}
                </div>

                <div className="rb-examples-paper-box">
                  <div className="rb-examples-paper-scaler">
                    <ResumeDocumentView
                      template={selectedExample?.templateId || "classic"}
                      profile={activeExampleProfile}
                      customization={{
                        headline: selectedExample?.headline,
                        summary: selectedExample?.summary,
                        skills: (selectedExample?.skills || []).join(", "),
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="rb-center-cta">
              <Link href="/resume-examples" className="rb-btn-outline">
                See All Resume Examples <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </section>

        {/* 7. BENTO PROOF CARD (#EDF1FF) + FAQ ACCORDION */}
        <section className="rb-section">
          <div className="rb-container rb-proof-faq-stack">
            <div className="rb-bento-proof">
              <div className="rb-bento-proof-left">
                <span className="rb-eyebrow">CANDIDATE FEEDBACK</span>
                <h2>Designed around clarity, control, and speed</h2>
                <p>Built for job seekers creating tailored applications without sacrificing accuracy.</p>
              </div>
              <div className="rb-bento-proof-cards">
                {REVIEW_QUOTES.map((q) => (
                  <blockquote key={q.author} className="rb-proof-card">
                    <span className="rb-proof-tag">
                      <Award size={13} /> {q.source}
                    </span>
                    <p>“{q.quote}”</p>
                    <footer>{q.author}</footer>
                  </blockquote>
                ))}
              </div>
            </div>

            <div className="rb-faq-split">
              <div className="rb-faq-left">
                <span className="rb-eyebrow">FREQUENTLY ASKED QUESTIONS</span>
                <h2>Quick answers before you begin</h2>
                <p>Everything about how CareerSphere saves data, handles AI suggestions, and exports files.</p>
                <Link href="/resources" className="rb-btn-outline">
                  <FileText size={15} /> Explore Career Resources
                </Link>
              </div>

              <div className="rb-faq-list">
                {FAQS.map((faq, idx) => {
                  const isOpen = openFaqIndex === idx;
                  return (
                    <div
                      key={faq.q}
                      className={`rb-faq-item ${isOpen ? "is-open" : ""}`}
                    >
                      <button
                        type="button"
                        className="rb-faq-trigger"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaqIndex(isOpen ? -1 : idx)}
                      >
                        <span>{faq.q}</span>
                        <ChevronDown size={17} />
                      </button>
                      {isOpen && (
                        <div className="rb-faq-body">
                          <p>{faq.a}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 8. FULL-WIDTH GRADIENT CTA BANNER */}
        <section className="rb-bottom-banner">
          <div className="rb-banner-orb rb-banner-orb-a" aria-hidden="true" />
          <div className="rb-banner-orb rb-banner-orb-b" aria-hidden="true" />
          <div className="rb-container rb-banner-content">
            <h2>Let&apos;s Land Your Dream Job Together</h2>
            <p>
              Create your CareerSphere account in seconds and organize every resume, cover letter, portfolio, and job target in one place.
            </p>
            <div className="rb-banner-ctas">
              {currentUser ? (
                <>
                  <Link href="/candidate/dashboard" className="rb-btn-gradient">
                    Open Dashboard <ArrowRight size={16} />
                  </Link>
                  <Link href="/candidate/resume" className="rb-btn-white-outline">
                    Go to Resume Studio
                  </Link>
                </>
              ) : (
                <>
                  <Link href="/register" className="rb-btn-gradient">
                    Start Your Resume Now <ArrowRight size={16} />
                  </Link>
                  <Link href="/login" className="rb-btn-white-outline">
                    Sign In to Account
                  </Link>
                </>
              )}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
