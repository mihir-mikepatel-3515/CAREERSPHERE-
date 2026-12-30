import { DEFAULT_SPEECH_TO_TEXT } from "@/lib/speech/registry.mjs";

const LANDING_FAQS = [
  {
    q: "Is CareerSphere free to use?",
    a: "Yes. You can build your Master Profile, create ATS-ready resumes and cover letters, publish an online portfolio, and search jobs on CareerSphere without paid plans.",
  },
  {
    q: "How does the Master Profile work?",
    a: "You enter or extract your career details once into your Master Profile and approve every change before saving. Your approved profile then populates your resumes, cover letters, and portfolio automatically.",
  },
  {
    q: "Are CareerSphere resumes ATS-friendly?",
    a: "CareerSphere formats resumes with clean semantic headings, selectable text, and structured sections designed for standard Applicant Tracking Systems.",
  },
  {
    q: "Can I download my resume as a PDF or Word file?",
    a: "Yes. In Resume Builder, choose Download PDF for a formatted copy or Download Word for an editable DOCX file.",
  },
  {
    q: "Can I publish my own online portfolio?",
    a: "Yes. After reaching 20% Master Profile completion, you can customize your Online Portfolio, publish a shareable link, or download a self-contained HTML copy.",
  },
  {
    q: "How much of my Master Profile must I complete before using the Career Kit?",
    a: "You need at least 20% Master Profile completion to unlock the Resume Builder, Cover Letter Builder, Online Portfolio, and Job tools.",
  },
];

const PRODUCT_LINKS = [
  { label: "Resume Builder", href: "/candidate/resume" },
  { label: "Cover Letter Builder", href: "/candidate/cover-letters" },
  { label: "Portfolio Builder", href: "/candidate/portfolio" },
  { label: "Job Finder", href: "/jobs" },
];

const RESOURCE_LINKS = [
  { label: "Resume Templates", href: "/templates" },
  { label: "Portfolio Templates", href: "/templates?type=portfolio" },
  { label: "Frequently Asked Questions", href: "/#faq" },
  { label: "Career Resources", href: "/resources" },
];

const COMPANY_LEGAL_LINKS = [
  { label: "About Us", href: "/about" },
  { label: "Contact Us", href: "/#contact" },
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms and Conditions", href: "/terms" },
];

export const defaults = {
  landingVersion: 1,
  speechToText: DEFAULT_SPEECH_TO_TEXT,
  eyebrow:"How CareerSphere Works",
  title: "One Profile,",
  accent: "Complete Career Kit",
  description: "Enter your career details once. Use your Master Profile to build a resume, write cover letters, publish a portfolio and find jobs.",
  notice: "",
  support: "",
  footer: "One Master Profile for ATS-ready resumes, tailored cover letters, a live online portfolio, and job search.",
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
  faqs: LANDING_FAQS,
  links: [
    ...PRODUCT_LINKS.map(link => ({ ...link, group: "Products" })),
    ...RESOURCE_LINKS.map(link => ({ ...link, group: "Resources" })),
    ...COMPANY_LEGAL_LINKS.map(link => ({ ...link, group: "Company & Legal" })),
  ],
};
