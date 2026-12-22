"use client";

import { useEffect, useRef, useState } from "react";
import {
  FileText,
  GraduationCap,
  BriefcaseBusiness,
  Search,
  LayoutTemplate,
  PenLine,
  Eye,
  Download,
  ArrowRight,
  Backpack,
  BookOpen,
} from "lucide-react";
import v from "./Welcome.module.css";
import { useWebsite } from "@/context/Website";
import Link from "next/link";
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
export function Landing({ all = false }) {
  const copy = useWebsite();
  const legacy = /portfolio|cover letter/i.test(copy.accent + copy.description);
  return (
    <div className={s.public}>
      <main className={s.wrap}>
        {all ? (
          <>
            <h1>Resume and CV templates</h1>
            <p>Choose a design to get started. You can change it later.</p>
          </>
        ) : (
          <div className={v.intro}>
            <header>
              <h1>
                {legacy
                  ? "Build Your Professional Resume & CV"
                  : copy.title + " " + copy.accent}
              </h1>
              <p>
                {legacy
                  ? "Create a resume or CV in minutes, choose a template and discover your next job opportunity."
                  : copy.description}
              </p>
              <div className={s.row}>
                <Link className={s.primary} href="/candidate/resume">
                  Create My Resume
                </Link>
                <Link href="/candidate/cv">Create CV</Link>
                <Link href="/jobs">Find Jobs</Link>
              </div>
              <Link href="/templates">Explore Templates →</Link>
            </header>
            <Demo />
          </div>
        )}
        {!all && (
          <div className={v.section}>
            <h2>Resume & CV templates</h2>
            <Link href="/templates">View all templates →</Link>
          </div>
        )}
        <Gallery small={!all} />
        {!all && <Journey />}
      </main>
      <div className={s.wrap}>
        <Footer />
      </div>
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
function Journey() {
  return (
    <section className={v.journey}>
      <h2>From first draft to PDF</h2>
      <div>
        {[
          [LayoutTemplate, "Choose template"],
          [PenLine, "Add information"],
          [Eye, "Preview document"],
          [Download, "Download PDF"],
        ].map(([Icon, title], i) => (
          <div key={title}>
            <Icon />
            {title}
            {i < 3 && <ArrowRight aria-hidden />}
          </div>
        ))}
      </div>
      <div className={v.people}>
        {[
          [Backpack, "Students"],
          [GraduationCap, "Graduates"],
          [BriefcaseBusiness, "Professionals"],
          [Search, "Job seekers"],
          [BookOpen, "Academics"],
        ].map(([Icon, title]) => (
          <span key={title}>
            <Icon size={18} />
            {title}
          </span>
        ))}
      </div>
      <Link className={s.primary} href="/candidate/resume">
        Start a resume →
      </Link>
    </section>
  );
}
function Footer() {
  return (
    <footer className={v.footer}>
      <div>
        <Link href="/">
          <FileText /> CareerSphere
        </Link>
        <p>Build documents and find work.</p>
        <small>© {new Date().getFullYear()} CareerSphere</small>
      </div>
      <nav aria-label="Footer">
        {[
          ["Resume Builder", "/candidate/resume"],
          ["CV Builder", "/candidate/cv"],
          ["Find Jobs", "/jobs"],
          ["About Us", "/about"],
          ["Contact Us", "/contact"],
          ["Privacy Policy", "/privacy"],
          ["Terms and Conditions", "/terms"],
        ].map(([title, path]) => (
          <Link key={path} aria-label={title + " · footer"} href={path}>
            {title}
          </Link>
        ))}
        <button
          aria-label="Change cookie and diagnostics preferences"
          onClick={() => window.dispatchEvent(new Event("cs-consent"))}
        >
          Cookie preferences
        </button>
      </nav>
    </footer>
  );
}
