"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Bookmark,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileText,
  HelpCircle,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  LockKeyhole,
  Mail,
  Search,
  Sparkles,
  Settings,
  Target,
  UserPlus,
  UserRound,
  X,
} from "lucide-react";

import { RESUME_TEMPLATES } from "@/data/resumeTemplates";
import { RESUME_EXAMPLES } from "@/data/examplesData";
import { getCurrentMember } from "@/lib/memberAuth";
import Footer from "@/app/components/layout/Footer";
import {
  calculateProfileCompletion,
  canAccessPortfolio,
  canAccessResume,
  createProfileProposals,
  getProfileData,
} from "@/lib/profileManager";
import ResumeDocumentView from "@/app/components/resume/ResumeDocumentView";
import ProfileInputMethods from "@/app/components/profile/ProfileInputMethods";

const CAREER_TOOLS = [
  {
    title: "AI Profile Builder",
    text: "Add career details by writing naturally, uploading a CV, or entering information manually.",
    href: "/candidate/profile",
    icon: Sparkles,
    tone: "violet",
  },
  {
    title: "Resume Studio",
    text: "Create, tailor, preview, and export multiple resume versions.",
    href: "/candidate/resume",
    icon: FileText,
    tone: "blue",
  },
  {
    title: "Cover Letter Studio",
    text: "Build a matching letter for a role and keep each version organized.",
    href: "/candidate/cover-letters",
    icon: Mail,
    tone: "rose",
  },
  {
    title: "Portfolio Studio",
    text: "Turn projects, skills, and work samples into a shareable portfolio.",
    href: "/candidate/portfolio",
    icon: Target,
    tone: "green",
  },
  {
    title: "ATS Resume Check",
    text: "Review resume structure and job keyword coverage before applying.",
    href: "/candidate/ats",
    icon: Search,
    tone: "amber",
  },
  {
    title: "Interview Practice",
    text: "Prepare with role-focused questions and keep your interview practice in one place.",
    href: "/candidate/interview",
    icon: HelpCircle,
    tone: "cyan",
  },
  {
    title: "Career Development",
    text: "Explore skills, career paths, and next steps for your professional goals.",
    href: "/candidate/career-development",
    icon: Compass,
    tone: "indigo",
  },
  {
    title: "Application Tracker",
    text: "Keep saved jobs and application progress together in your workspace.",
    href: "/candidate/applications",
    icon: LayoutDashboard,
    tone: "teal",
  },
  {
    title: "Saved Jobs",
    text: "Save roles from the India and worldwide job boards to revisit later.",
    href: "/candidate/saved-jobs",
    icon: Bookmark,
    tone: "blue",
  },
  {
    title: "Notifications",
    text: "Keep profile reviews and workspace updates easy to find.",
    href: "/candidate/notifications",
    icon: Bell,
    tone: "amber",
  },
  {
    title: "Account Settings",
    text: "Manage workspace preferences and account details.",
    href: "/candidate/settings",
    icon: Settings,
    tone: "indigo",
  },
];

const JOB_MARKETS = [
  { label: "Surat", href: "/jobs?region=india&location=Surat" },
  { label: "Navsari", href: "/jobs?region=india&location=Navsari" },
  { label: "Valsad", href: "/jobs?region=india&location=Valsad" },
  { label: "Vapi", href: "/jobs?region=india&location=Vapi" },
  { label: "Gujarat", href: "/jobs?region=gujarat" },
  { label: "Worldwide remote", href: "/jobs?region=remote" },
];

const CATEGORIES = [
  { icon: "💻", name: "IT & Software", description: "Development & software" },
  { icon: "⚙️", name: "Engineering", description: "Technical & engineering" },
  { icon: "🏭", name: "Manufacturing", description: "Production & ops" },
  { icon: "📊", name: "Banking & Finance", description: "Finance & accounting" },
  { icon: "🏥", name: "Healthcare", description: "Medical & clinical" },
  { icon: "💊", name: "Pharmaceutical", description: "Pharma & life sciences" },
  { icon: "📢", name: "Sales & Marketing", description: "Sales & brand growth" },
  { icon: "🏨", name: "Hospitality", description: "Hotels & tourism" },
  { icon: "🎓", name: "Education", description: "Teaching & training" },
  { icon: "🚚", name: "Logistics", description: "Supply chain & ops" },
  { icon: "🏗️", name: "Construction", description: "Infrastructure & build" },
  { icon: "✨", name: "Other Industries", description: "More career fields" },
];

const JOB_SEARCH_CATEGORIES = [
  "IT & Software",
  "Engineering",
  "Manufacturing",
  "Banking & Finance",
  "Healthcare",
  "Pharmaceutical",
  "Sales & Marketing",
  "Hospitality",
  "Education",
  "Logistics & Transportation",
  "Other",
];

const STEPS = [
  {
    number: "01",
    title: "Build Master Profile",
    text: "Start manually, paste career notes, or upload an existing PDF/DOCX CV.",
  },
  {
    number: "02",
    title: "Review & Approve AI",
    text: "Verify every extracted suggestion before anything enters your profile.",
  },
  {
    number: "03",
    title: "Customize Resumes",
    text: "Pick templates, reorder sections live, and build job-targeted versions.",
  },
  {
    number: "04",
    title: "Publish & Track",
    text: "Export clean PDFs, share your live portfolio URL, and manage applications.",
  },
];

const FAQS = [
  {
    q: "Does AI overwrite my Master Profile automatically?",
    a: "No. Every detail extracted from pasted text or PDF/DOCX uploads enters the Profile Review panel so you can edit, clarify, approve, or reject each item.",
  },
  {
    q: "Can I keep multiple resume versions for different jobs?",
    a: "Yes. Resume Studio lets you create, duplicate, rename, and tailor independent resume versions without modifying your Master Profile.",
  },
  {
    q: "When do Resume Studio and Portfolio Studio unlock?",
    a: "Resume Studio unlocks once your approved Master Profile reaches 60% completion. Reaching 80% unlocks Portfolio Studio and live portfolio links.",
  },
  {
    q: "Which export formats are supported?",
    a: "You can export print-ready single/multi-page A4 PDFs, plain text (.txt), Word-compatible (.doc), and shareable preview links.",
  },
];

const HOME_DEMO_PROFILE = {
  personalInfo: {
    fullName: "Alex Morgan",
    email: "alex.morgan@example.com",
    mobile: "+91 98765 43210",
    location: "Ahmedabad, India",
  },
  professionalHeadline: "Senior Operations Specialist",
  professionalSummary:
    "Detail-oriented operations leader with 6+ years streamlining teams and KPI delivery.",
  workExperience: [
    {
      id: "home-exp-1",
      jobTitle: "Operations Lead",
      company: "Northstar Services",
      startDate: "2021",
      isCurrent: true,
      description: "Standardized KPI reporting and raised on-time delivery to 98%.",
    },
  ],
  education: [
    {
      id: "home-edu-1",
      degree: "MBA in Operations",
      institution: "Gujarat University",
      graduationYear: "2020",
    },
  ],
};

const HOME_DEMO_CUSTOMIZATION = {
  headline: HOME_DEMO_PROFILE.professionalHeadline,
  summary: HOME_DEMO_PROFILE.professionalSummary,
  skills: "Operations Planning, Process Improvement, KPI Reporting, Stakeholder Alignment",
};

export default function SingleScreenHome() {
  const router = useRouter();
  const [authReady, setAuthReady] = useState(false);
  const [member, setMember] = useState(null);
  const [profileSnapshot, setProfileSnapshot] = useState({
    name: "Candidate",
    completion: 0,
    resumeAccess: false,
    portfolioAccess: false,
  });

  const [activeFaqIndex, setActiveFaqIndex] = useState(0);
  const [directoryOpen, setDirectoryOpen] = useState(false);

  const syncAuthAndProfile = useCallback(() => {
    const currentMember = getCurrentMember();
    setMember(currentMember);

    if (currentMember) {
      const profile = getProfileData();
      setProfileSnapshot({
        name:
          profile?.personalInfo?.fullName ||
          currentMember?.name ||
          "Candidate",
        completion: calculateProfileCompletion(profile),
        resumeAccess: canAccessResume(profile),
        portfolioAccess: canAccessPortfolio(profile),
      });
    }
    setAuthReady(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) syncAuthAndProfile();
    });

    function onStorageOrFocus() {
      syncAuthAndProfile();
    }

    function onKeyDown(event) {
      if (event.key === "Escape") {
        setDirectoryOpen(false);
      }
    }

    window.addEventListener("storage", onStorageOrFocus);
    window.addEventListener("focus", onStorageOrFocus);
    window.addEventListener("careersphere-profile-updated", onStorageOrFocus);
    window.addEventListener("keydown", onKeyDown);

    return () => {
      cancelled = true;
      window.removeEventListener("storage", onStorageOrFocus);
      window.removeEventListener("focus", onStorageOrFocus);
      window.removeEventListener("careersphere-profile-updated", onStorageOrFocus);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [syncAuthAndProfile]);

  async function handleQuickAnalysis(proposals, source) {
    if (!Array.isArray(proposals) || proposals.length === 0) {
      throw new Error("No profile suggestions were received.");
    }
    const proposalSource =
      source === "DOCUMENT_UPLOAD" ? "DOCUMENT_UPLOAD" : "AI_TEXT";
    const result = createProfileProposals(proposals, proposalSource);
    if (result === false || result?.success === false) {
      throw new Error(
        result?.message || "Unable to prepare profile suggestions for review."
      );
    }
    router.push("/candidate/profile");
    return result;
  }

  function handleQuickManualRedirect(isOpen) {
    if (isOpen) {
      router.push("/candidate/profile?mode=manual");
    }
  }

  const previewTemplates = RESUME_TEMPLATES.slice(0, 8);
  const previewExamples = RESUME_EXAMPLES.slice(0, 3);
  const templateRailRef = useRef(null);

  function scrollTemplateRail(direction) {
    templateRailRef.current?.scrollBy({
      left: direction * Math.max(260, templateRailRef.current.clientWidth * 0.72),
      behavior: "smooth",
    });
  }

  // ========================================================
  // LOGGED-IN USER VIEW: Focused Candidate Workspace Console
  // (No marketing landing page or onboarding clutter)
  // ========================================================
  if (authReady && member) {
    return (
      <main className="cs-home-viewport">
        <div className="cs-home-stage">
          <section className="cs-home-panel cs-logged-workspace" aria-label="Candidate Quick Workspace">
            <div className="cs-logged-header-card">
              <div>
                <span className="cs-completion-eyebrow">LOGGED-IN WORKSPACE</span>
                <h1>Welcome back, {profileSnapshot.name}</h1>
                <p>
                  Manage your Master Profile, generate tailored resumes, and track applications.
                </p>
              </div>

              <div className="cs-logged-completion-box">
                <div className="cs-logged-completion-meta">
                  <span>Profile Completion</span>
                  <strong>{profileSnapshot.completion}%</strong>
                </div>
                <div className="cs-progress-track">
                  <div
                    className="cs-progress-fill"
                    style={{ width: `${profileSnapshot.completion}%` }}
                  />
                </div>
                <div className="cs-unlock-status">
                  <span className={profileSnapshot.resumeAccess ? "is-unlocked" : ""}>
                    {profileSnapshot.resumeAccess ? <CheckCircle2 size={13} /> : <LockKeyhole size={13} />}
                    Resume: {profileSnapshot.resumeAccess ? "Unlocked" : "60% required"}
                  </span>
                  <span className={profileSnapshot.portfolioAccess ? "is-unlocked" : ""}>
                    {profileSnapshot.portfolioAccess ? <CheckCircle2 size={13} /> : <LockKeyhole size={13} />}
                    Portfolio: {profileSnapshot.portfolioAccess ? "Unlocked" : "80% required"}
                  </span>
                </div>
              </div>

              <div className="cs-logged-primary-ctas">
                <Link href="/candidate/dashboard" className="primary-btn">
                  <LayoutDashboard size={15} /> Open Dashboard
                </Link>
                <Link href="/candidate/profile" className="secondary-btn">
                  <UserRound size={15} /> Master Profile
                </Link>
              </div>
            </div>

            {/* Direct Studio Navigation Cards */}
            <div className="cs-logged-studios-row">
              <Link
                href={profileSnapshot.resumeAccess ? "/candidate/resume" : "/candidate/profile"}
                className="cs-logged-studio-link"
              >
                <FileText size={17} />
                <div>
                  <strong>Resume Studio</strong>
                  <span>{profileSnapshot.resumeAccess ? "Create & export CVs" : "Unlocks at 60%"}</span>
                </div>
                <ArrowUpRight size={15} />
              </Link>

              <Link href="/candidate/cover-letters" className="cs-logged-studio-link">
                <Mail size={17} />
                <div>
                  <strong>Cover Letters</strong>
                  <span>Tailored job letters</span>
                </div>
                <ArrowUpRight size={15} />
              </Link>

              <Link
                href={profileSnapshot.portfolioAccess ? "/candidate/portfolio" : "/candidate/profile"}
                className="cs-logged-studio-link"
              >
                <Target size={17} />
                <div>
                  <strong>Portfolio Studio</strong>
                  <span>{profileSnapshot.portfolioAccess ? "Live website links" : "Unlocks at 80%"}</span>
                </div>
                <ArrowUpRight size={15} />
              </Link>

              <Link href="/candidate/jobs" className="cs-logged-studio-link">
                <BriefcaseBusiness size={17} />
                <div>
                  <strong>Find Jobs &amp; Tracker</strong>
                  <span>Browse &amp; apply cleanly</span>
                </div>
                <ArrowUpRight size={15} />
              </Link>
            </div>

            {/* Essential AI Text Box, Upload CV & Fill Manually Quick Panel */}
            <div className="cs-logged-input-panel">
              <ProfileInputMethods
                onAnalyzeText={handleQuickAnalysis}
                onAnalyzeDocument={handleQuickAnalysis}
                showManualForm={false}
                onShowManualFormChange={handleQuickManualRedirect}
              />
            </div>
          </section>
        </div>

        <footer className="cs-home-statusbar">
          <div className="cs-home-status-left">
            <span>© 2026 CareerSphere</span>
            <span className="cs-home-status-dot">·</span>
            <span>Signed in as {member.email || profileSnapshot.name}</span>
          </div>
          <nav className="cs-home-status-links" aria-label="Workspace quick links">
            <Link href="/candidate/dashboard">Dashboard</Link>
            <Link href="/candidate/profile">Profile</Link>
            <Link href="/candidate/resume">Resumes</Link>
            <Link href="/candidate/portfolio">Portfolio</Link>
            <Link href="/candidate/settings">Settings</Link>
          </nav>
        </footer>
      </main>
    );
  }

  // ========================================================
  // FIRST-TIME / LOGGED-OUT VISITOR VIEW
  // Focused landing with Sign In, Create Account & CareerSphere Preview
  // ========================================================
  return (
    <>
    <main className="cs-home-viewport cs-marketing-home">
      <div className="cs-home-stage cs-marketing-stage">
          <section id="home-overview" className="cs-home-panel cs-home-hero-grid cs-marketing-hero" aria-label="CareerSphere Visitor Preview">
            <div className="cs-home-hero-copy">
              <div className="hero-tag">
                <span className="hero-tag-dot" />
                CAREERSPHERE · RESUME &amp; CAREER STUDIO
              </div>

              <h1>
                Build a resume that <span>opens new doors.</span>
              </h1>

              <p className="cs-home-hero-sub">
                Create a polished, ATS-aware resume from your career profile or an existing CV. Refine every detail, explore roles, and keep your application tools together.
              </p>

              <div className="cs-home-cta-row">
                <Link href="/register" className="primary-btn">
                  <UserPlus size={15} /> Create My Resume
                </Link>
                <Link href="/candidate/profile?mode=upload" className="secondary-btn">
                  <FileText size={15} /> Import Existing CV
                </Link>
                <a href="#home-templates" className="cs-home-text-link">
                  Browse templates <ArrowRight size={14} />
                </a>
              </div>

              <div className="hero-trust cs-home-trust-row">
                <span>
                  <CheckCircle2 size={14} /> Guided writing and profile review
                </span>
                <span>
                  <CheckCircle2 size={14} /> {RESUME_TEMPLATES.length} resume templates
                </span>
                <span>
                  <CheckCircle2 size={14} /> Job search in India and worldwide
                </span>
              </div>
            </div>

            <div className="cs-home-hero-showcase">
              <div className="cs-home-hero-showcase-head">
                <div><span>SAMPLE RESUME PREVIEW</span><strong>Choose a design. Make it yours.</strong></div>
                <span className="cs-home-template-count">{RESUME_TEMPLATES.length}+ layouts</span>
              </div>
              <div className="cs-home-hero-paper-frame" aria-label="Sample resume template preview">
                <div className="cs-home-hero-paper-scale">
                  <ResumeDocumentView
                    template={previewTemplates[0]?.id || "classic"}
                    profile={HOME_DEMO_PROFILE}
                    customization={HOME_DEMO_CUSTOMIZATION}
                  />
                </div>
              </div>
              <div className="cs-home-hero-showcase-foot">
                <span><CheckCircle2 size={14} /> Preview your resume as you edit</span>
                <Link href="/templates">Explore designs <ArrowRight size={14} /></Link>
              </div>
            </div>
          </section>

          <section id="home-tools" className="cs-home-panel cs-home-section-panel cs-marketing-section" aria-label="CareerSphere career tools">
            <div className="cs-home-panel-head">
              <div>
                <span className="section-eyebrow">ONE CONNECTED WORKSPACE</span>
                <h2>Every career tool, in the right place</h2>
                <p>Start with one profile, then move naturally from building documents to finding work and tracking progress.</p>
              </div>
            </div>
            <div className="cs-home-grid-4 cs-marketing-tools-grid">
              {CAREER_TOOLS.map((tool) => {
                const Icon = tool.icon;
                return (
                  <Link href={tool.href} key={tool.title} className="cs-home-card cs-marketing-tool-card">
                    <span className={`cs-marketing-tool-icon ${tool.tone}`}><Icon size={19} /></span>
                    <h3>{tool.title}</h3>
                    <p>{tool.text}</p>
                    <span className="cs-home-card-link">Explore tool <ArrowRight size={14} /></span>
                  </Link>
                );
              })}
            </div>
          </section>

        <section id="home-jobs" className="cs-home-panel cs-home-section-panel cs-marketing-section" aria-label="Find Jobs">
            <div className="cs-home-panel-head">
              <div>
                <span className="section-eyebrow">FIND YOUR OPPORTUNITY</span>
                <h2>Find live opportunities near you or worldwide</h2>
              </div>
              <Link href="/jobs" className="cs-home-card-link">
                Open Full Job Board <ArrowRight size={14} />
              </Link>
            </div>

            <form className="job-search-box cs-home-search-compact" action="/jobs" method="GET">
              <div className="search-field">
                <label htmlFor="ss-keyword">Role or keyword</label>
                <input
                  id="ss-keyword"
                  type="search"
                  name="keyword"
                  placeholder="Job title, skills or company"
                />
              </div>
              <div className="search-field">
                <label htmlFor="ss-location">Where?</label>
                <input
                  id="ss-location"
                  type="text"
                  name="location"
                  placeholder="City, state or country"
                />
              </div>
              <div className="search-field">
                <label htmlFor="ss-category">Industry</label>
                <select id="ss-category" name="category" defaultValue="">
                  <option value="">All categories</option>
                  {JOB_SEARCH_CATEGORIES.map((category) => (
                    <option value={category} key={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>
              <div className="search-field">
                <label htmlFor="ss-region">Region</label>
                <select id="ss-region" name="region" defaultValue="india">
                  <option value="india">India</option>
                  <option value="remote">Worldwide remote</option>
                </select>
              </div>
              <button type="submit" className="search-submit">
                Search <ArrowRight size={15} />
              </button>
            </form>

            <div className="cs-home-grid-3 cs-home-compact-cards cs-marketing-market-grid">
              {JOB_MARKETS.map((market) => (
                <Link href={market.href} className="cs-home-card cs-marketing-market-card" key={market.label}>
                  <span className="cs-marketing-market-pin"><BriefcaseBusiness size={16} /></span>
                  <strong>{market.label}</strong>
                  <span>Browse live job listings <ArrowRight size={13} /></span>
                </Link>
              ))}
            </div>
        </section>

        <section id="home-templates" className="cs-home-panel cs-home-section-panel cs-marketing-section" aria-label="Templates">
              <div className="cs-home-panel-head">
              <div>
                <span className="section-eyebrow">TEMPLATE LIBRARY</span>
                <h2>{RESUME_TEMPLATES.length} ATS-aware templates built for clarity</h2>
              </div>
              <div className="cs-home-head-links">
                  <div className="cs-home-rail-controls" aria-label="Template carousel controls">
                    <button type="button" aria-label="Previous templates" onClick={() => scrollTemplateRail(-1)}><ChevronLeft size={17} /></button>
                    <button type="button" aria-label="Next templates" onClick={() => scrollTemplateRail(1)}><ChevronRight size={17} /></button>
                  </div>
                <Link href="/templates" className="primary-btn cs-home-mini-btn">
                  Explore All {RESUME_TEMPLATES.length} Templates <ArrowRight size={14} />
                </Link>
              </div>
            </div>

            <div className="cs-home-template-rail" ref={templateRailRef}>
              {previewTemplates.map((tpl) => (
                <Link
                  href={`/templates/${tpl.id}`}
                  key={tpl.id}
                  className="cs-home-card cs-home-template-preview cs-home-tpl-compact"
                >
                  <div className="resume-miniature-frame cs-home-stage-frame">
                    <div className="resume-miniature-scaler">
                      <ResumeDocumentView
                        template={tpl.id}
                        profile={HOME_DEMO_PROFILE}
                        customization={HOME_DEMO_CUSTOMIZATION}
                      />
                    </div>
                  </div>
                  <div className="cs-home-tpl-meta">
                    <span className="resume-template-category">{tpl.category}</span>
                    <h3>{tpl.name}</h3>
                    <span className="cs-home-card-link">Preview &amp; Use →</span>
                  </div>
                </Link>
              ))}
            </div>
        </section>

        <section id="home-examples" className="cs-home-panel cs-home-section-panel cs-marketing-section" aria-label="Examples and Categories">
            <div className="cs-home-panel-head">
              <div>
                <span className="section-eyebrow">ROLE EXAMPLES &amp; INDUSTRIES</span>
                <h2>Inspect sample CVs and explore top categories</h2>
              </div>
              <div className="cs-home-head-links">
                <Link href="/resume-examples" className="cs-home-card-link">
                  Resume Examples →
                </Link>
                <Link href="/cover-letter-examples" className="cs-home-card-link">
                  Cover Letter Examples →
                </Link>
              </div>
            </div>

            <div className="cs-home-grid-3 cs-home-compact-cards">
              {previewExamples.map((ex) => (
                <article key={ex.slug} className="cs-home-card cs-home-example-tile">
                  <span className="resume-template-category">{ex.industry}</span>
                  <h3>{ex.title}</h3>
                  <p>{ex.summary}</p>
                  <Link href={`/resume-examples/${ex.slug}`} className="cs-home-card-link">
                    Inspect example →
                  </Link>
                </article>
              ))}
            </div>

            <div className="cs-home-categories-grid">
              {CATEGORIES.slice(0, 8).map((category) => (
                <Link
                  className="cs-home-category-tile"
                  href={`/jobs?category=${encodeURIComponent(category.name)}`}
                  key={category.name}
                >
                  <span className="cs-home-cat-icon">{category.icon}</span>
                  <div>
                    <strong>{category.name}</strong>
                    <span>{category.description}</span>
                  </div>
                </Link>
              ))}
            </div>
        </section>

        <section id="home-workflow" className="cs-home-panel cs-home-section-panel cs-marketing-section" aria-label="Workflow and FAQ">
            <div className="cs-home-grid-4 cs-home-compact-cards">
              {STEPS.map((step) => (
                <article key={step.number} className="cs-home-card cs-home-step-tile">
                  <span className="cs-home-step-num">{step.number}</span>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </article>
              ))}
            </div>

            <div className="cs-home-workflow-split">
              <div className="cs-home-faq-compact">
                <div className="cs-home-mini-title">Common Questions</div>
                <div className="cs-home-faq-tabs">
                  {FAQS.map((faq, idx) => (
                    <button
                      key={faq.q}
                      type="button"
                      className={`cs-home-faq-btn ${activeFaqIndex === idx ? "is-active" : ""}`}
                      onClick={() => setActiveFaqIndex(idx)}
                    >
                      {faq.q}
                    </button>
                  ))}
                </div>
                <div className="cs-home-faq-answer">
                  <p>{FAQS[activeFaqIndex]?.a}</p>
                </div>
              </div>

              <div className="cs-home-testimonials-compact">
                <div className="cs-home-mini-title">A workflow that keeps you in control</div>
                <div className="cs-home-quotes-stack">
                  <p className="cs-marketing-proof-point"><CheckCircle2 size={15} /> Review profile suggestions before saving.</p>
                  <p className="cs-marketing-proof-point"><CheckCircle2 size={15} /> Keep separate resume versions for different roles.</p>
                  <p className="cs-marketing-proof-point"><CheckCircle2 size={15} /> Apply through links to the original job listing.</p>
                </div>
              </div>
            </div>
          </section>
      </div>

      {/* Minimal Status & Navigation Footer Bar */}
      <footer className="cs-home-statusbar">
        <div className="cs-home-status-left">
          <span>© 2026 CareerSphere</span>
          <span className="cs-home-status-dot">·</span>
          <span>Sign in or create an account to start building</span>
        </div>

        <nav className="cs-home-status-links" aria-label="Footer quick links">
          <Link href="/resources">Resources</Link>
          <Link href="/about">About</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <button
            type="button"
            className="cs-home-directory-btn"
            onClick={() => setDirectoryOpen(true)}
          >
            All Links
          </button>
        </nav>
      </footer>

      {directoryOpen && (
        <div
          className="cs-home-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="CareerSphere directory"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDirectoryOpen(false);
          }}
        >
          <div className="cs-home-modal-card">
            <header className="cs-home-modal-head">
              <div>
                <strong>CareerSphere Directory</strong>
                <span>Explore all templates, examples, job boards, and guides</span>
              </div>
              <button
                type="button"
                aria-label="Close directory"
                onClick={() => setDirectoryOpen(false)}
              >
                <X size={18} />
              </button>
            </header>

            <div className="cs-home-directory-grid">
              <div>
                <h3>Templates &amp; Examples</h3>
                <Link href="/templates" onClick={() => setDirectoryOpen(false)}>Resume Templates</Link>
                <Link href="/resume-examples" onClick={() => setDirectoryOpen(false)}>Resume Examples</Link>
                <Link href="/cover-letter-examples" onClick={() => setDirectoryOpen(false)}>Cover Letter Examples</Link>
                <Link href="/register" onClick={() => setDirectoryOpen(false)}>Create Account</Link>
                <Link href="/signin" onClick={() => setDirectoryOpen(false)}>Sign In</Link>
              </div>
              <div>
                <h3>Explore Jobs</h3>
                <Link href="/jobs" onClick={() => setDirectoryOpen(false)}>Find Jobs</Link>
                <Link href="/jobs?region=india" onClick={() => setDirectoryOpen(false)}>Jobs in India</Link>
                <Link href="/jobs?region=remote" onClick={() => setDirectoryOpen(false)}>Worldwide Remote Jobs</Link>
                <Link href="/jobs?region=remote" onClick={() => setDirectoryOpen(false)}>Remote Jobs</Link>
              </div>
              <div>
                <h3>Resources &amp; Legal</h3>
                <Link href="/resources" onClick={() => setDirectoryOpen(false)}>Career Resources &amp; Help</Link>
                <Link href="/about" onClick={() => setDirectoryOpen(false)}>About Us</Link>
                <Link href="/contact" onClick={() => setDirectoryOpen(false)}>Contact Support</Link>
                <Link href="/privacy" onClick={() => setDirectoryOpen(false)}>Privacy Policy</Link>
                <Link href="/terms" onClick={() => setDirectoryOpen(false)}>Terms of Use</Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
    <Footer />
    </>
  );
}
