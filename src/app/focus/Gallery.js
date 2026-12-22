"use client";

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
  const { hiddenTemplates = [] } = useWebsite();
  const active = designs.filter(
    (d) => !hiddenTemplates.includes(d.id) && (!type || type === d.type),
  );
  const options = small
    ? [
        ...active.filter((d) => d.type === "resume").slice(0, 2),
        ...active.filter((d) => d.type === "cv").slice(0, 1),
      ]
    : active;
  return (
    <div className={s.gallery}>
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
          <Link
            key={d.id}
            className={s.tile}
            href={"/candidate/" + d.type + "?template=" + d.id}
          >
            {label}
          </Link>
        );
      })}
    </div>
  );
}

export function Landing({ all = false }) {
  const copy = useWebsite();
  const legacy = /portfolio|cover letter/i.test(copy.accent + copy.description);
  return (
    <main className={s.public}>
      <div className={s.wrap}>
        {all ? (
          <>
            <h1>Resume and CV templates</h1>
            <p>Choose a design to get started. You can change it later.</p>
          </>
        ) : (
          <header className={s.hero}>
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
        )}
        <Gallery small={!all} />
        {!all && (
          <section className={s.box}>
            <h2>From first draft to PDF</h2>
            <p>
              1. Choose a template　 2. Add your details　 3. Review and save as
              PDF
            </p>
            <div className={s.row}>
              <Link href="/jobs">Find local or remote jobs →</Link>
              <Link href="/candidate/resume">Start a resume →</Link>
            </div>
          </section>
        )}
        <footer className={s.row}>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/contact">Contact</Link>
          <button
            aria-label="Change cookie and diagnostics preferences"
            onClick={() => window.dispatchEvent(new Event("cs-consent"))}
          >
            Cookie preferences
          </button>
        </footer>
      </div>
    </main>
  );
}
