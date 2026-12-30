import { DEFAULT_SPEECH_TO_TEXT } from "@/lib/speech/registry.mjs";

export const defaults = {
  speechToText: DEFAULT_SPEECH_TO_TEXT,
  eyebrow:"CAREERSPHERE ALL-IN-ONE CAREER STUDIO",
  title:"Build Your Professional",
  accent:"Resume & CV",
  description:"Create a resume or CV in minutes, choose a template and discover your next job opportunity.",
  notice:"",
  footer:"Create your resume or CV and find jobs.",
  support:"",
  pillars: [{"title": "ATS Resumes & CVs", "text": "Tailored layouts for industry & academia"}, {"title": "Smart Cover Letters", "text": "Role-matched letters in seconds"}, {"title": "Live Online Portfolios", "text": "Publish your personal career website"}],
  features: [
  {
    title: "Master Profile + AI Review",
    text: "Paste career notes or upload an existing CV. Every extracted fact enters review first so AI never invents experience.",
  },
  {
    title: "All ATS-Aware Templates",
    text: "Switch cleanly between chronological, two-column, executive, technical, and minimal layouts without losing content.",
  },
  {
    title: "Instant Job Tailoring",
    text: "Target specific job descriptions using verified skills and export independent resume versions for each application.",
  },
  {
    title: "Matching Cover Letters",
    text: "Craft role-specific cover letters grounded in your Master Profile with synchronized colors and typography.",
  },
  {
    title: "All Live Portfolio Designs",
    text: "Generate an instant shareable online portfolio website featuring animated Swiss, Minimal, Creative, and Bento designs.",
  },
  {
    title: "Job Search & Kanban Tracker",
    text: "Discover roles across India and worldwide, save jobs, inspect ATS match scores, and track applications by stage.",
  },
],
  products: [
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
],
  faqs: [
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
    a: "Resume Studio, Cover Letters, Portfolio Studio, and Job tools all unlock at 20% approved Master Profile completion.",
  },
  {
    q: "Which export formats are supported right now?",
    a: "You can print/save crisp A4 & Letter PDFs, export plain-text (.txt), download Word-compatible (.doc) files, and share live online portfolio links.",
  },
  {
    q: "Where do candidates and admins sign in?",
    a: "Candidates register or sign in at /register and /login. Demo administrators can manage jobs, categories, users, and thresholds via the Admin Portal (/admin/login).",
  },
],
  links: [
  {
    "group": "Resumes",
    "href": "/templates",
    "label": "All Templates"
  },
  {
    "group": "Resumes",
    "href": "/resume-examples",
    "label": "Resume Examples"
  },
  {
    "group": "Resumes",
    "href": "/candidate/resume",
    "label": "Resume Studio"
  },
  {
    "group": "Resumes",
    "href": "/candidate/ats",
    "label": "ATS Checker"
  },
  {
    "group": "Studios",
    "href": "/cover-letter-examples",
    "label": "Cover Letters"
  },
  {
    "group": "Studios",
    "href": "/candidate/cover-letters",
    "label": "Letter Studio"
  },
  {
    "group": "Studios",
    "href": "/candidate/portfolio",
    "label": "Portfolio Studio"
  },
  {
    "group": "Studios",
    "href": "/candidate/interview",
    "label": "Interview Studio"
  },
  {
    "group": "Jobs & Growth",
    "href": "/jobs",
    "label": "Find Jobs"
  },
  {
    "group": "Jobs & Growth",
    "href": "/jobs?region=india",
    "label": "Jobs in India"
  },
  {
    "group": "Jobs & Growth",
    "href": "/jobs?region=remote",
    "label": "Remote Jobs"
  },
  {
    "group": "Jobs & Growth",
    "href": "/candidate/applications",
    "label": "Application Tracker"
  },
  {
    "group": "Support",
    "href": "/resources",
    "label": "Career Guides"
  },
  {
    "group": "Support",
    "href": "/about",
    "label": "About Us"
  },
  {
    "group": "Support",
    "href": "/contact",
    "label": "Contact"
  },
  {
    "group": "Support",
    "href": "/privacy",
    "label": "Privacy & Terms"
  }
],
};
