import "server-only";
import { defaults } from "@/lib/siteDefaults";

const originalFaqs = [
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
];

const originalLinks = [
  { group: "Resumes", href: "/templates", label: "All Templates" },
  { group: "Resumes", href: "/resume-examples", label: "Resume Examples" },
  { group: "Resumes", href: "/candidate/resume", label: "Resume Studio" },
  { group: "Resumes", href: "/candidate/ats", label: "ATS Checker" },
  { group: "Studios", href: "/cover-letter-examples", label: "Cover Letters" },
  { group: "Studios", href: "/candidate/cover-letters", label: "Letter Studio" },
  { group: "Studios", href: "/candidate/portfolio", label: "Portfolio Studio" },
  { group: "Studios", href: "/candidate/interview", label: "Interview Studio" },
  { group: "Jobs & Growth", href: "/jobs", label: "Find Jobs" },
  { group: "Jobs & Growth", href: "/jobs?region=india", label: "Jobs in India" },
  { group: "Jobs & Growth", href: "/jobs?region=remote", label: "Remote Jobs" },
  { group: "Jobs & Growth", href: "/candidate/applications", label: "Application Tracker" },
  { group: "Support", href: "/resources", label: "Career Guides" },
  { group: "Support", href: "/about", label: "About Us" },
  { group: "Support", href: "/contact", label: "Contact" },
  { group: "Support", href: "/privacy", label: "Privacy & Terms" }
];

const earlyThresholds = "Resume Studio unlocks at 60% approved Master Profile completion, and Portfolio Studio unlocks at 80% completion (configurable in the Admin Panel).";

// Only upgrade known starter values. Authored revisions remain editable.
export function landingCopy(content) {
  if (content.landingVersion === 1) return content;
  const copy = { ...content, landingVersion: 1 };
  const oldFields = {
    title: ["Build Your", "Build Your Professional"],
    accent: ["Resume, Cover Letter & Live Portfolio", "Resume & CV"],
    description: [
      "Create ATS-ready resumes and CVs, generate matching cover letters in seconds, and publish your own live online portfolio website—all powered by one smart career profile.",
      "Create a resume or CV in minutes, choose a template and discover your next job opportunity.",
    ],
    eyebrow: ["CAREERSPHERE ALL-IN-ONE CAREER STUDIO"],
  };
  for (const [field, values] of Object.entries(oldFields)) {
    if (values.includes(content[field])) copy[field] = defaults[field];
  }
  if (content.faqs.length === originalFaqs.length && originalFaqs.every(({ q, a }, index) => {
    const item = content.faqs[index];
    return item.q === q && (item.a === a || (index === 2 && item.a === earlyThresholds));
  })) copy.faqs = defaults.faqs;
  if (content.links.length === originalLinks.length && originalLinks.every(({ label, group, href }, index) => {
    const item = content.links[index];
    return item.label === label && item.group === group && item.href === href;
  })) copy.links = defaults.links;
  return copy;
}
