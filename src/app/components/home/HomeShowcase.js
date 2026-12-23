import Link from "next/link";
import { RESUME_TEMPLATES } from "@/data/resumeTemplates";
import { RESUME_EXAMPLES } from "@/data/examplesData";
import ResumeDocumentView from "@/app/components/resume/ResumeDocumentView";

const HOME_DEMO_PROFILE = {
  personalInfo: {
    fullName: "Alex Morgan",
    email: "alex.morgan@example.com",
    mobile: "+91 98765 43210",
    location: "Ahmedabad, India",
  },
  professionalHeadline: "Senior Operations Specialist",
  professionalSummary:
    "Structured, detail-oriented professional with 6+ years leading cross-functional teams and measurable operational improvements.",
  workExperience: [
    {
      id: "home-exp-1",
      jobTitle: "Operations Lead",
      company: "Northstar Services",
      startDate: "2021",
      isCurrent: true,
      description:
        "Standardized KPI reporting and improved on-time delivery to 98%.",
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
  skills: "Operations Planning, Process Improvement, Reporting, Stakeholder Alignment",
};

const TESTIMONIALS = [
  {
    quote:
      "Having one Master Profile saved me hours—every time I tailor a resume for an operations role, my verified history stays consistent.",
    author: "Riya Desai",
    role: "Operations Supervisor · Ahmedabad",
  },
  {
    quote:
      "The proposal review step gave me confidence because nothing got added to my CV without my approval.",
    author: "Arjun Mehta",
    role: "Frontend Engineer · Pune",
  },
  {
    quote:
      "Switching templates and exporting clean A4 PDFs alongside a matching cover letter made applications effortless.",
    author: "Neha Kapoor",
    role: "Business Analyst · Remote",
  },
];

const FAQS = [
  {
    q: "Does AI overwrite my Master Career Profile automatically?",
    a: "No. Every detail extracted from pasted text or uploaded PDF/DOCX CVs appears in the Profile Review panel so you can edit, clarify, approve, or reject each item.",
  },
  {
    q: "Can I maintain multiple resume versions for different roles?",
    a: "Yes. Resume Studio lets you create, duplicate, rename, and tailor independent resume versions without modifying your Master Profile or other versions.",
  },
  {
    q: "How do Resume Builder and Portfolio Studio unlock?",
    a: "Once your approved Master Profile reaches 50% completion, Resume Studio, CV Studio, Cover Letters, and Portfolio Studio unlock.",
  },
  {
    q: "Which export formats are supported right now?",
    a: "You can export print-ready A4 or US Letter PDFs, plain-text (.txt), Word-compatible (.doc), and shareable local preview links.",
  },
];

export default function HomeShowcase() {
  const previewTemplates = RESUME_TEMPLATES.slice(0, 4);
  const previewExamples = RESUME_EXAMPLES.slice(0, 3);

  return (
    <>
      <section className="cs-home-band">
        <div className="cs-home-inner">
          <div className="section-heading">
            <span className="section-eyebrow">TEMPLATE LIBRARY</span>
            <h2>Designed for clarity &amp; ATS readability</h2>
            <p>
              Start with {RESUME_TEMPLATES.length} original CareerSphere templates—or explore role-specific examples.
            </p>
          </div>

          <div className="cs-home-grid-4">
            {previewTemplates.map((tpl) => (
              <Link
                href={`/templates/${tpl.id}`}
                key={tpl.id}
                className="cs-home-card cs-home-template-preview"
              >
                <div className="resume-miniature-frame cs-home-miniature-frame">
                  <div className="resume-miniature-scaler">
                    <ResumeDocumentView
                      template={tpl.id}
                      profile={HOME_DEMO_PROFILE}
                      customization={HOME_DEMO_CUSTOMIZATION}
                    />
                  </div>
                </div>
                <span className="resume-template-category">{tpl.category}</span>
                <h3>{tpl.name}</h3>
                <p>{tpl.description}</p>
                <span className="cs-home-card-link">Preview &amp; Use →</span>
              </Link>
            ))}
          </div>

          <div className="featured-footer" style={{ display: "flex", justifyContent: "center", gap: 24, flexWrap: "wrap" }}>
            <Link href="/templates">Explore all {RESUME_TEMPLATES.length} templates →</Link>
            <Link href="/resume-examples">Browse resume examples →</Link>
            <Link href="/cover-letter-examples">View cover letter examples →</Link>
          </div>
        </div>
      </section>

      <section className="cs-home-band cs-home-band-soft">
        <div className="cs-home-inner">
          <div className="section-heading">
            <span className="section-eyebrow">ROLE-SPECIFIC EXAMPLES</span>
            <h2>Start faster from real career structures</h2>
            <p>See strong summaries and skill sets tailored by industry.</p>
          </div>

          <div className="cs-home-grid-3">
            {previewExamples.map((ex) => (
              <article key={ex.slug} className="cs-home-card">
                <span className="resume-template-category">{ex.industry}</span>
                <h3>{ex.title}</h3>
                <p>{ex.summary}</p>
                <Link href={`/resume-examples/${ex.slug}`} className="cs-home-card-link">
                  Inspect example →
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="cs-home-band">
        <div className="cs-home-inner">
          <div className="section-heading">
            <span className="section-eyebrow">TRUSTED WORKFLOW</span>
            <h2>Built for thoughtful job seekers</h2>
          </div>

          <div className="cs-home-grid-3">
            {TESTIMONIALS.map((item) => (
              <blockquote key={item.author} className="cs-home-card cs-home-quote">
                <p>“{item.quote}”</p>
                <footer>
                  <strong>{item.author}</strong>
                  <span>{item.role}</span>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>

      <section className="cs-home-band cs-home-band-soft">
        <div className="cs-home-inner">
          <div className="section-heading">
            <span className="section-eyebrow">FREQUENTLY ASKED QUESTIONS</span>
            <h2>Common questions about CareerSphere</h2>
          </div>

          <div className="cs-home-faq-list">
            {FAQS.map((faq) => (
              <details key={faq.q} className="cs-home-faq">
                <summary>{faq.q}</summary>
                <p>{faq.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
