import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";

import { RESUME_EXAMPLES } from "@/data/examplesData";
import ResumeDocumentView from "@/app/components/resume/ResumeDocumentView";
import PrintResumeButton from "@/app/components/resume/PrintResumeButton";
import Footer from "@/app/components/layout/Footer";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const example = RESUME_EXAMPLES.find((item) => item.slug === slug);
  return {
    title: example ? `${example.title} Resume Example | CareerSphere` : "Example Not Found | CareerSphere",
  };
}

async function ExampleDetailContent({ params }) {
  const { slug } = await params;
  const example = RESUME_EXAMPLES.find((item) => item.slug === slug);
  if (!example) notFound();

  const sampleProfile = {
    personalInfo: {
      fullName: "Sample Candidate",
      email: "candidate@example.com",
      mobile: "+91 98765 43210",
      location: "India / Remote",
    },
    professionalHeadline: example.headline,
    professionalSummary: example.summary,
    workExperience: example.sampleExperience.map((item, idx) => ({
      id: `ex-${idx}`,
      jobTitle: item.jobTitle,
      company: item.company,
      startDate: item.dates.split("–")[0]?.trim(),
      endDate: item.dates.split("–")[1]?.trim(),
      description: item.description,
    })),
  };

  return (
    <section className="cs-public-section">
      <div className="cs-public-container">
        <Link href="/resume-examples" className="cs-studio-back" style={{ marginBottom: 20 }}>
          <ArrowLeft size={16} /> Back to Resume Examples
        </Link>

        <div className="cs-template-detail-grid">
          <div className="cs-public-card">
            <span className="section-eyebrow">{example.industry.toUpperCase()}</span>
            <h1 style={{ fontSize: 28, marginTop: 8, color: "#0f172a" }}>
              {example.title} Resume Example
            </h1>
            <p style={{ marginTop: 8 }}>{example.experienceLevel}</p>

            <h2 style={{ marginTop: 20 }}>Summary Guidance</h2>
            <p>{example.summary}</p>

            <h2 style={{ marginTop: 20 }}>Recommended Skills</h2>
            <div className="resume-skill-chips">
              {example.skills.map((skill) => (
                <span key={skill}>{skill}</span>
              ))}
            </div>

            <div className="cs-public-cta-actions" style={{ marginTop: 24 }}>
              <Link href={`/candidate/resume?example=${example.slug}`} className="primary-btn">
                Use This Example <ArrowRight size={16} />
              </Link>
              <PrintResumeButton />
              <Link href="/templates" className="secondary-btn">
                Choose Different Template
              </Link>
            </div>
          </div>

          <div className="resume-full-preview-area" style={{ borderRadius: 16 }}>
            <ResumeDocumentView
              template={example.templateId}
              profile={sampleProfile}
              customization={{
                headline: example.headline,
                summary: example.summary,
                skills: example.skills.join(", "),
              }}
            />
          </div>
        </div>
      </div>

      <div className="resume-print-sheet" aria-hidden="true">
        <ResumeDocumentView
          template={example.templateId}
          profile={sampleProfile}
          customization={{
            headline: example.headline,
            summary: example.summary,
            skills: example.skills.join(", "),
          }}
        />
      </div>
    </section>
  );
}

export default function ResumeExampleDetailPage({ params }) {
  return (
    <main className="cs-public-page">
      <Suspense fallback={<div style={{ padding: "48px 24px" }}>Loading example...</div>}>
        <ExampleDetailContent params={params} />
      </Suspense>
      <Footer />
    </main>
  );
}
