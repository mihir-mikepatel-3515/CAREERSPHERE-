"use client";

import { useMemo, useRef, useState } from "react";
import { useWebsite } from "@/context/Website";
import Link from "next/link";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  FileText,
  LogIn,
  Sparkles,
  UserPlus,
} from "lucide-react";

import { RESUME_TEMPLATES } from "@/data/resumeTemplates";
import { RESUME_EXAMPLES } from "@/data/examplesData";
import { useAuth } from "@/context/AuthContext";
import Footer from "@/app/components/layout/Footer";
import DeferredPreview from "@/app/components/resume/DeferredPreview";
import HeroProductShowcase from "@/app/components/home/HeroProductShowcase";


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
  const copy = useWebsite();
  const { currentUser } = useAuth();

  const [templateDotIdx, setTemplateDotIdx] = useState(0);
  const [showcaseTab, setShowcaseTab] = useState("templates");
  const [selectedExampleSlug, setSelectedExampleSlug] = useState(
    RESUME_EXAMPLES[0]?.slug || ""
  );

  const templateRailRef = useRef(null);

  const previewTemplates = useMemo(() => RESUME_TEMPLATES.slice(0, 10), []);
  const previewExamples = useMemo(() => RESUME_EXAMPLES.slice(0, 10), []);
  const selectedExample = useMemo(
    () =>
      previewExamples.find((ex) => ex.slug === selectedExampleSlug) ||
      previewExamples[0],
    [previewExamples, selectedExampleSlug]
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

  const workflowSteps = [
    {
      step: "01",
      title: "Add your story",
      text: "Import from an existing CV, paste a short summary, or fill your Master Profile once.",
    },
    {
      step: "02",
      title: "Pick a template",
      text: "Switch between 10 clean, ATS-ready layouts and tailor content to any job description.",
    },
    {
      step: "03",
      title: "Export & apply",
      text: "Download A4 PDFs or Word files, publish a live portfolio link, and track applications.",
    },
  ];

  return (
    <>
      <main className="rb-home">
        {/* 1. HERO SECTION */}
        <section className="rb-hero-section">
          <div className="rb-container rb-hero-grid">
            <div className="rb-hero-visual">
              <HeroProductShowcase />
            </div>

            <div className="rb-hero-copy">
              <span className="rb-eyebrow cs-hero-eyebrow">{copy.eyebrow}</span>

              <h1>
                {copy.title} <span>{copy.accent}</span>
              </h1>

              <p className="rb-hero-sub">{copy.description}</p>

              <div className="rb-hero-ctas">
                {currentUser ? (
                  <>
                    <Link href="/candidate/dashboard" className="rb-btn-gradient cs-hero-primary">
                      <Sparkles size={16} /> Open Dashboard
                    </Link>
                    <Link href="/candidate/resume" className="rb-btn-outline cs-hero-secondary">
                      <FileText size={16} /> Resume Studio
                    </Link>
                  </>
                ) : (
                  <>
                    <Link href="/register" className="rb-btn-gradient cs-hero-primary">
                      <UserPlus size={16} /> Get Started Free
                    </Link>
                    <Link href="/login" className="rb-btn-outline cs-hero-secondary">
                      <LogIn size={16} /> Sign In
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 2. 3-STEP WORKFLOW */}
        <section className="rb-section">
          <div className="rb-container">
            <div className="rb-section-center-head">
              <h2>How CareerSphere works</h2>
              <p>One verified profile powering your resumes, cover letters, and job search.</p>
            </div>

            <div className="rb-value-grid">
              {workflowSteps.map((item) => (
                <article className="rb-value-card" key={item.step}>
                  <span className="rb-eyebrow">{item.step}</span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 3. UNIFIED TEMPLATES & EXAMPLES SHOWCASE (10 SAMPLES EACH) */}
        <section id="home-templates" className="rb-section rb-section-soft rb-template-showcase">
          <div className="rb-container">
            <div className="rb-section-center-head">
              <h2>Templates &amp; Role Examples</h2>
              <p>Explore 10 ATS-friendly templates or inspect 10 real role examples.</p>

              <div style={{ display: "inline-flex", gap: "0.5rem", marginTop: "1rem" }} role="tablist" aria-label="Showcase mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={showcaseTab === "templates"}
                  className={showcaseTab === "templates" ? "rb-btn-gradient" : "rb-btn-outline"}
                  onClick={() => setShowcaseTab("templates")}
                >
                  Templates (10)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={showcaseTab === "examples"}
                  className={showcaseTab === "examples" ? "rb-btn-gradient" : "rb-btn-outline"}
                  onClick={() => setShowcaseTab("examples")}
                >
                  Role Examples (10)
                </button>
              </div>
            </div>
          </div>

          {showcaseTab === "templates" ? (
            <>
              <div className="rb-carousel-stage">
                <div className="rb-carousel-track" ref={templateRailRef}>
                  {previewTemplates.map((tpl) => (
                    <Link
                      href={`/templates/${tpl.id}`}
                      key={tpl.id}
                      className="rb-template-slide"
                    >
                      <div className="rb-template-thumb">
                        <div className="resume-miniature-scaler" inert aria-hidden="true">
                          <DeferredPreview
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

                <div className="rb-dots" role="group" aria-label="Template slides">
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
                  Browse Templates <ArrowRight size={15} />
                </Link>
              </div>
            </>
          ) : (
            <div className="rb-container">
              <div className="rb-examples-explorer">
                <div className="rb-examples-list" role="tablist" aria-label="Sample industries">
                  {previewExamples.map((ex) => {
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
                    <div className="rb-examples-paper-scaler" aria-hidden="true" inert>
                      <DeferredPreview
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
                  Browse Role Examples <ArrowRight size={15} />
                </Link>
              </div>
            </div>
          )}
        </section>

        {/* 4. COMPACT FINAL CTA BANNER */}
        <section className="rb-bottom-banner">
          <div className="rb-container rb-banner-content">
            <h2>Ready to build your next application?</h2>
            <p>
              Create your account in seconds and keep your profile, resumes, cover letters, and job applications in one place.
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
                    Sign In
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
