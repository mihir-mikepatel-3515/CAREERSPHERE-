import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";

import { RESUME_TEMPLATES, resolveEnhancvTemplateId } from "@/data/resumeTemplates";
import ResumeDocumentView from "@/app/components/resume/ResumeDocumentView";
import PrintResumeButton from "@/app/components/resume/PrintResumeButton";
import Footer from "@/app/components/layout/Footer";

const SAMPLE_PROFILE = {
  personalInfo: {
    fullName: "Alex Morgan",
    email: "alex.morgan@example.com",
    mobile: "+91 98765 43210",
    location: "Ahmedabad, India",
  },
  professionalHeadline: "Senior Operations & Product Specialist",
  professionalSummary:
    "Structured, detail-oriented professional with 6+ years leading cross-functional workflows, customer experience programs, and measurable operational improvements.",
  workExperience: [
    {
      id: "demo-1",
      jobTitle: "Operations Lead",
      company: "Northstar Services",
      startDate: "2021",
      isCurrent: true,
      description:
        "Coordinated multi-team schedules, standardized KPI reporting, and raised customer satisfaction scores from 4.1 to 4.8.",
    },
    {
      id: "demo-2",
      jobTitle: "Operations Coordinator",
      company: "Meridian Group",
      startDate: "2019",
      endDate: "2021",
      description:
        "Managed vendor onboarding, quality audits, and monthly SLA reviews across 3 regional hubs.",
    },
  ],
  education: [
    {
      id: "edu-1",
      degree: "MBA in Operations Management",
      institution: "Gujarat University",
      graduationYear: "2019",
    },
  ],
  projects: [
    {
      id: "proj-1",
      projectName: "Service Workflow Automation",
      role: "Project Lead",
      description: "Reduced manual scheduling turnaround time by 30% across 35 team members.",
    },
  ],
  certifications: [
    {
      id: "cert-1",
      certificateName: "Lean Six Sigma Green Belt",
      issuingOrganization: "ASQ",
      issueDate: "2022",
    },
  ],
};

const SAMPLE_CUSTOMIZATION = {
  headline: SAMPLE_PROFILE.professionalHeadline,
  summary: SAMPLE_PROFILE.professionalSummary,
  skills: "Operations Planning, Process Improvement, Data Reporting, Stakeholder Management, Team Leadership, SQL",
};

export async function generateMetadata({ params }) {
  const { templateId } = await params;
  const resolvedId = resolveEnhancvTemplateId(templateId, { strict: true });
  const template = RESUME_TEMPLATES.find((item) => item.id === resolvedId);
  return {
    title: template ? `${template.name} Template` : "Template Not Found",
  };
}

async function TemplateDetailContent({ params }) {
  const { templateId } = await params;
  const resolvedId = resolveEnhancvTemplateId(templateId, { strict: true });
  const template = RESUME_TEMPLATES.find((item) => item.id === resolvedId);
  if (!template) notFound();

  return (
    <section className="cs-public-section">
      <div className="cs-public-container">
        <Link href="/templates" className="cs-studio-back" style={{ marginBottom: 20 }}>
          <ArrowLeft size={16} /> Back to all templates
        </Link>

        <div className="cs-template-detail-grid">
          <div className="cs-public-card">
            <span className="section-eyebrow">{template.category.toUpperCase()}</span>
            <h1 style={{ fontSize: 30, marginTop: 8, color: "var(--text-primary)" }}>{template.name}</h1>
            <p style={{ marginTop: 10 }}>{template.description}</p>

            <ul className="cs-template-highlights">
              <li>
                <CheckCircle2 size={16} />
                <span>{template.twoColumn ? "Two-column structured layout" : "Single-column linear flow"}</span>
              </li>
              <li>
                <CheckCircle2 size={16} />
                <span>{template.atsFriendly ? "ATS-aware section hierarchy" : "Visual editorial emphasis"}</span>
              </li>
              <li>
                <CheckCircle2 size={16} />
                <span>A4 PDF export and print preview</span>
              </li>
              <li>
                <CheckCircle2 size={16} />
                <span>Synced safely with your approved Master Profile</span>
              </li>
            </ul>

            <div className="cs-public-cta-actions" style={{ marginTop: 24 }}>
              <Link href={`/candidate/${template.type === "cv" ? "cv" : "resume"}?template=${template.id}`} className="primary-btn">
                Use This Template <ArrowRight size={16} />
              </Link>
              <PrintResumeButton />
              <Link href="/resume-examples" className="secondary-btn">
                Browse Resume Examples
              </Link>
            </div>
          </div>

          <div className="resume-full-preview-area" style={{ borderRadius: 16 }}>
            <ResumeDocumentView
              template={template.id}
              profile={SAMPLE_PROFILE}
              customization={SAMPLE_CUSTOMIZATION}
            />
          </div>
        </div>
      </div>

      <div className="resume-print-sheet" aria-hidden="true">
        <ResumeDocumentView
          template={template.id}
          profile={SAMPLE_PROFILE}
          customization={SAMPLE_CUSTOMIZATION}
        />
      </div>
    </section>
  );
}

export default function TemplateDetailPage({ params }) {
  return (
    <main className="cs-public-page">
      <Suspense fallback={<div style={{ padding: "48px 24px" }}>Loading template...</div>}>
        <TemplateDetailContent params={params} />
      </Suspense>
      <Footer />
    </main>
  );
}
