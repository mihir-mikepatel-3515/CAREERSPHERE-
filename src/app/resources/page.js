"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, HelpCircle, Search } from "lucide-react";
import Footer from "@/app/components/layout/Footer";

const GUIDES = [
  {
    id: "g-resume-ats",
    category: "Resume Writing",
    title: "How to Format an ATS-Readable Single or Two-Column Resume",
    summary:
      "Learn clear hierarchy, reverse-chronological dates, measurable impact bullets, and when single-column beats two-column.",
    href: "/candidate/ats",
    cta: "Run ATS Analyzer",
  },
  {
    id: "g-master-profile",
    category: "CareerSphere Workflow",
    title: "Keeping One Verified Master Profile Across Unlimited Job Applications",
    summary:
      "Why reviewing AI-extracted suggestions protects accuracy and powers resumes, cover letters, and portfolios simultaneously.",
    href: "/candidate/profile",
    cta: "Open Master Profile",
  },
  {
    id: "g-cover-letter",
    category: "Cover Letters",
    title: "The 3-Paragraph Job-Specific Cover Letter Structure",
    summary:
      "Hook with role fit, connect verified achievements to company needs, and match visual branding with your resume.",
    href: "/cover-letter-examples",
    cta: "See Examples",
  },
  {
    id: "g-interview",
    category: "Interview Prep",
    title: "Answering Behavioral & Technical Questions Using STAR",
    summary:
      "Structure Situation, Task, Action, and Result clearly and back up answers with real metrics from your Master Profile.",
    href: "/candidate/interview",
    cta: "Open Interview Studio",
  },
  {
    id: "g-portfolio",
    category: "Portfolios",
    title: "Turning Projects Into Scannable Online Case Studies",
    summary:
      "Present role scope, tools used, outcomes, and live project links clearly for recruiters and hiring managers.",
    href: "/candidate/portfolio",
    cta: "Open Portfolio Studio",
  },
  {
    id: "g-international",
    category: "Global Resumes",
    title: "India, Canada, USA, UK & Europe CV Convention Differences",
    summary:
      "Know when to use A4 vs US Letter, omit photos, or include detailed certifications and languages.",
    href: "/templates",
    cta: "Browse Templates",
  },
];

const CATEGORIES = ["All", "Resume Writing", "Cover Letters", "Interview Prep", "Portfolios", "Global Resumes", "CareerSphere Workflow"];

export default function CareerResourcesPage() {
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GUIDES.filter((g) => {
      if (category !== "All" && g.category !== category) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.summary.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  return (
    <main className="cs-public-page">
      <section className="cs-public-hero">
        <div className="cs-public-container">
          <span className="section-eyebrow">CAREER RESOURCES &amp; HELP CENTER</span>
          <h1>Practical career guides, writing playbooks &amp; FAQs</h1>
          <p>
            Actionable advice for building verified resumes, writing tailored cover letters,
            passing ATS readability checks, and preparing for interviews.
          </p>
        </div>
      </section>

      <section className="cs-public-section">
        <div className="cs-public-container">
          <div className="resume-section-heading">
            <div className="resume-filter-list" style={{ marginBottom: 0 }}>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`resume-filter ${category === cat ? "active" : ""}`}
                  onClick={() => setCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div style={{ position: "relative" }}>
              <input
                type="search"
                className="resume-template-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search guides & help topics..."
                aria-label="Search career resources"
              />
            </div>
          </div>

          <div className="cs-public-grid" style={{ marginTop: 22 }}>
            {filtered.map((item) => (
              <article key={item.id} className="cs-public-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <span className="resume-template-category">
                  <BookOpen size={13} style={{ display: "inline", marginRight: 5 }} />
                  {item.category}
                </span>
                <h2>{item.title}</h2>
                <p>{item.summary}</p>
                <Link
                  href={item.href}
                  className="cs-home-card-link"
                  style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                >
                  {item.cta} <ArrowRight size={14} />
                </Link>
              </article>
            ))}
          </div>

          <div className="cs-public-cta" style={{ marginTop: 32 }}>
            <div>
              <h2><HelpCircle size={18} style={{ display: "inline", marginRight: 6 }} /> Need personal support?</h2>
              <p>Visit Contact Support or explore our role-specific resume examples.</p>
            </div>
            <div className="cs-public-cta-actions">
              <Link href="/contact" className="primary-btn">
                Contact Support
              </Link>
              <Link href="/resume-examples" className="secondary-btn">
                <Search size={15} /> Resume Examples
              </Link>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
