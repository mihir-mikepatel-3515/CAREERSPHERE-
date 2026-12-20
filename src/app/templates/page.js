"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Eye } from "lucide-react";

import {
  RESUME_TEMPLATES,
  RESUME_TEMPLATE_FILTERS,
} from "@/data/resumeTemplates";
import ResumeDocumentView from "@/app/components/resume/ResumeDocumentView";
import Footer from "@/app/components/layout/Footer";

const DEMO_PREVIEW_PROFILE = {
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
        "Coordinated multi-team schedules, standardized KPI reporting, and increased on-time delivery to 98%.",
    },
  ],
  education: [
    {
      id: "edu-1",
      degree: "MBA in Operations Management",
      institution: "Gujarat University",
      graduationYear: "2020",
    },
  ],
  technicalSkills: [
    { skillName: "Operations Planning" },
    { skillName: "Process Improvement" },
    { skillName: "Data Reporting" },
    { skillName: "Stakeholder Management" },
  ],
};

const DEMO_CUSTOMIZATION = {
  headline: DEMO_PREVIEW_PROFILE.professionalHeadline,
  summary: DEMO_PREVIEW_PROFILE.professionalSummary,
  skills: "Operations Planning, Process Improvement, Data Reporting, Stakeholder Management, Team Leadership",
};

export default function PublicTemplatesPage() {
  const [activeFilter, setActiveFilter] = useState("All");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return RESUME_TEMPLATES.filter((item) => {
      const matchesCategory =
        activeFilter === "All" ||
        (activeFilter === "ATS"
          ? item.atsFriendly || item.category === "ATS"
          : item.category === activeFilter);
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [activeFilter, query]);

  return (
    <main className="cs-public-page">
      <section className="cs-public-hero">
        <div className="cs-public-container">
          <span className="section-eyebrow">RESUME TEMPLATE GALLERY</span>
          <h1>{RESUME_TEMPLATES.length} ATS-aware resume designs ready to customize.</h1>
          <p>
            Preview every design live, inspect layout details, and start building
            directly from your approved Master Career Profile.
          </p>
        </div>
      </section>

      <section className="cs-public-section">
        <div className="cs-public-container">
          <div className="resume-section-heading">
            <div className="resume-filter-list" style={{ marginBottom: 0 }}>
              {RESUME_TEMPLATE_FILTERS.map((filter) => (
                <button
                  key={filter}
                  type="button"
                  className={`resume-filter ${activeFilter === filter ? "active" : ""}`}
                  onClick={() => setActiveFilter(filter)}
                >
                  {filter}
                </button>
              ))}
            </div>

            <input
              type="search"
              className="resume-template-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search templates..."
              aria-label="Search resume templates"
            />
          </div>

          <div className="resume-template-grid" style={{ marginTop: 24 }}>
            {filtered.map((template) => (
              <article className="resume-template-card" key={template.id}>
                <Link
                  href={`/templates/${template.id}`}
                  className="resume-template-preview-button"
                  aria-label={"Inspect template " + template.name}
                  style={{ textDecoration: "none" }}
                >
                  <div className="resume-miniature-frame">
                    <div className="resume-miniature-scaler" inert aria-hidden="true">
                      <ResumeDocumentView
                        template={template.id}
                        profile={DEMO_PREVIEW_PROFILE}
                        customization={DEMO_CUSTOMIZATION}
                      />
                    </div>
                    <span className="resume-preview-overlay">
                      <Eye size={15} /> Inspect Template
                    </span>
                  </div>
                </Link>

                <div className="resume-template-information">
                  <div className="resume-template-meta-row">
                    <span className="resume-template-category">{template.category}</span>
                    {template.atsFriendly && <span className="resume-ats-pill">ATS Ready</span>}
                  </div>
                  <div className="resume-template-title-row">
                    <div>
                      <h3>{template.name}</h3>
                    </div>
                  </div>
                  <div className="resume-template-actions">
                    <Link
                      href={`/candidate/resume?template=${template.id}`}
                      className="resume-use-button"
                      style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 }}
                    >
                      Use Template <ArrowRight size={13} />
                    </Link>
                    <Link href={`/templates/${template.id}`} className="resume-view-button">
                      Details
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
