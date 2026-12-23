"use client";

import { useEffect, useRef, useState } from "react";
import {
  FileText,
  GraduationCap,
  BriefcaseBusiness,
  Search,
  Download,
  ChevronDown,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import Workflow from "./Workflow";
import v from "./Welcome.module.css";
import { useWebsite } from "@/context/Website";
import Link from "next/link";
import Footer from "@/app/components/layout/Footer";
import { RESUME_TEMPLATES } from "@/data/resumeTemplates";
import DeferredPreview from "../components/resume/DeferredPreview";
import s from "./Focus.module.css";

const choices = [
  ["classic-slate", "Classic", "Simple, single-column work history"],
  ["modern-cyan-banner", "Modern", "Bright heading and spacious sections"],
  ["executive-navy-sidebar", "Executive", "Navy sidebar for senior roles"],
  ["google-tech-bar", "Technical", "Compact technical experience"],
  ["timeline-accent", "Fresher", "A timeline for projects and placements"],
  ["google-college-stripe", "Student", "Education and campus projects"],
  ["botanical-editorial", "Creative", "An editorial layout with personality"],
  [
    "high-performer-photo",
    "Contemporary",
    "Portrait with clear section dividers",
  ],
  ["dark-sidebar-left", "Skills First", "Skills in a prominent left column"],
  ["double-rule-serif", "Academic CV", "Serif type for academic records"],
  ["swiss-rules", "Professional CV", "Structured experience with fine rules"],
  ["navy-top-banner", "International CV", "Strong title and contact header"],
];
export const designs = choices.map(([key, name, description]) => ({
  ...RESUME_TEMPLATES.find((t) => t.id === "enhancv-" + key),
  name,
  description,
  type: name.endsWith("CV") ? "cv" : "resume",
}));
const sample = {
  personalInfo: {
    fullName: "Alex Morgan",
    email: "alex@example.org",
    location: "Ahmedabad, India",
  },
  professionalHeadline: "Product Designer",
  professionalSummary:
    "I design digital tools that make public services easier to use.",
  workExperience: [
    {
      jobTitle: "Product Designer",
      company: "Design Studio",
      startDate: "2022",
      isCurrent: true,
      responsibilities:
        "Led user research and prototyping for an accessible transit app.\nCreated a shared component library.",
    },
  ],
  education: [
    { degree: "BA Design", institution: "School of Design", endDate: "2021" },
  ],
  technicalSkills: ["Research", "Illustration", "Figma", "Prototyping"],
  projects: [
    {
      projectName: "City map",
      description: "Accessible wayfinding for local commuters.",
    },
  ],
};

export function Gallery({ type, choose, small = false, profile }) {
  const [preview, setPreview] = useState(null);
  const { hiddenTemplates = [] } = useWebsite();
  const active = designs.filter(
    (d) => !hiddenTemplates.includes(d.id) && (!type || type === d.type),
  );
  const options = small
    ? [
        ...active.filter((d) => d.type === "resume").slice(0, 4),
        ...active.filter((d) => d.type === "cv").slice(0, 2),
      ]
    : active;
  return (
    <div className={choose ? s.gallery : s.gallery+" "+v.samples}>
      {options.map((d) => {
        const label = (
          <>
            <div className={s.thumb} inert aria-hidden="true">
              <div>
                <DeferredPreview
                  template={d.id}
                  profile={profile?.personalInfo?.fullName ? profile : sample}
                />
              </div>
            </div>
            <strong>{d.name}</strong>
            <span>{d.description}</span>
            <b>
              {choose ? "Select" : "Create"} {d.type === "cv" ? "CV" : "resume"}{" "}
              →
            </b>
          </>
        );
        return choose ? (
          <button
            type="button"
            className={s.tile}
            key={d.id}
            onClick={() => choose(d.id)}
          >
            {label}
          </button>
        ) : (
          <article key={d.id} className={v.tile}>
            <button
              onClick={() => setPreview(d)}
              aria-label={"Preview " + d.name}
            >
              <Sheet design={d} />
              <strong>{d.name}</strong>
            </button>
            <small>{d.description}</small>
            <Link href={url(d)}>Use Template →</Link>
          </article>
        );
      })}
      {preview && <Preview design={preview} close={() => setPreview(null)} />}
    </div>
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
    a: "You need at least 50% Master Profile completion to unlock the Resume / CV Builder, Cover Letter Builder, and Online Portfolio. Job search is always open.",
  },
];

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

export function Landing({ all = false, demos }) {
  const { currentUser } = useAuth();
  const primaryHref = currentUser ? "/candidate/dashboard" : "/register";
  const [templateFilter, setTemplateFilter] = useState("all");
  return (
    <div className={s.public}>
      <main className={s.wrap}>
        {all ? (
          <>
            <h1>Resume and CV templates</h1>
            <p>Choose a design to get started. You can change it later.</p>
            <div className={s.row} role="group" aria-label="Filter templates by document type">
              {[
                ["all", "All"],
                ["resume", "Resume"],
                ["cv", "CV"],
              ].map(([key, text]) => (
                <button
                  key={key}
                  type="button"
                  className={templateFilter === key ? s.primary : s.line}
                  aria-pressed={templateFilter === key}
                  onClick={() => setTemplateFilter(key)}
                >
                  {text}
                </button>
              ))}
            </div>
            <Gallery type={templateFilter === "all" ? undefined : templateFilter} />
          </>
        ) : (
          <>
            <div className={v.intro}>
              <header>
                <h1>One Profile, Complete Career Kit</h1>
                <p>
                  Build your Master Profile once and create ATS-ready resumes, academic CVs, professional cover letters, and a live online portfolio. Discover matching job opportunities and manage your entire career journey in one place.
                </p>
                <div className={s.row}>
                  <Link className={s.primary} href={primaryHref}>
                    Get Started Free →
                  </Link>
                  <Link href="/templates">Explore Templates →</Link>
                  <Link href="/jobs">Find Jobs</Link>
                </div>
              </header>
              <Demo />
            </div>
            <Workflow steps={demos} />
            <section aria-label="ATS-Ready Resume and CV Templates">
              <div className={v.section}>
                <h2>ATS-Ready Resume &amp; CV Templates</h2>
                <Link href="/templates">Explore All Templates →</Link>
              </div>
              <Gallery small />
            </section>
            <FaqAccordion />
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
function url(d) {
  return "/candidate/" + d.type + "?template=" + d.id;
}
function Sheet({ design, profile = sample }) {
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
        <DeferredPreview template={design.id} profile={profile} />
      </div>
    </div>
  );
}
function Preview({ design, profile, close }) {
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
      aria-label={design.name + " preview"}
    >
      <div>
        <strong>{design.name}</strong>
        <Link href={url(design)}>Use Template</Link>
        <button type="button" onClick={() => ref.current.close()}>
          Close
        </button>
      </div>
      <Sheet design={design} profile={profile} />
    </dialog>
  );
}
const jobs = [
  ["Frontend Developer", "Ahmedabad, India"],
  ["Product Designer", "London, UK"],
  ["Data Analyst", "Remote"],
];
function Demo() {
  const { hiddenTemplates = [] } = useWebsite();
  const [tab, switchTab] = useState("resume"),
    [id, select] = useState(""),
    [name, rename] = useState(sample.personalInfo.fullName),
    [query, search] = useState(""),
    [place, filter] = useState(""),
    [preview, show] = useState(false);
  const available = designs.filter(
    (d) => d.type === tab && !hiddenTemplates.includes(d.id),
  );
  const design = available.find((d) => d.id === id) || available[0];
  const profile = {
    ...sample,
    personalInfo: { ...sample.personalInfo, fullName: name || "Your name" },
    ...(tab === "cv"
      ? {
          professionalHeadline: "Design Researcher",
          education: [
            {
              degree: "MSc Human Computer Interaction",
              institution: "Institute of Design",
              endDate: "2024",
            },
            ...sample.education,
          ],
        }
      : {}),
  };
  const matches = jobs.filter(
    ([role, city]) =>
      (!place || city === place) &&
      role.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <section className={v.demo} aria-label="Interactive product samples">
      <div className={v.tabs}>
        {[
          ["resume", FileText, "Resume"],
          ["cv", GraduationCap, "CV"],
          ["jobs", Search, "Jobs"],
        ].map(([key, Icon, label]) => (
          <button
            key={key}
            onClick={() => switchTab(key)}
            aria-pressed={tab === key}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>
      {tab === "jobs" ? (
        <div className={v.jobs}>
          <strong>Sample jobs · illustrative only</strong>
          <input
            aria-label="Sample job title"
            placeholder="Search by job title"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <select
            aria-label="Sample job location"
            value={place}
            onChange={(e) => filter(e.target.value)}
          >
            <option value="">All locations</option>
            {jobs.map(([, city]) => (
              <option key={city}>{city}</option>
            ))}
          </select>
          {matches.map(([role, city]) => (
            <div key={role}>
              <BriefcaseBusiness size={18} /> <strong>{role}</strong>{" "}
              <small>{city}</small>
            </div>
          ))}
          {!matches.length && <p>No sample matches</p>}
          <Link href="/jobs">Browse live jobs →</Link>
        </div>
      ) : design ? (
        <div className={v.editor}>
          <div>
            <small>Try a sample · unsaved</small>
            <label>
              Full name
              <input
                maxLength={40}
                value={name}
                onChange={(e) => rename(e.target.value)}
              />
            </label>
            <label>
              Template
              <select aria-label="Template"
                value={design.id}
                onChange={(e) => select(e.target.value)}
              >
                {available.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
            <button onClick={() => show(true)}>
              <Download size={16} /> PDF preview
            </button>
          </div>
          <button aria-label="Enlarge sample" onClick={() => show(true)}>
            <Sheet design={design} profile={profile} />
          </button>
          {preview && (
            <Preview
              design={design}
              profile={profile}
              close={() => show(false)}
            />
          )}
        </div>
      ) : (
        <p>No designs available</p>
      )}
    </section>
  );
}
