"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, FileText } from "lucide-react";

import { RESUME_EXAMPLES } from "@/data/examplesData";
import Footer from "@/app/components/layout/Footer";

export default function ResumeExamplesPage() {
  const [industry, setIndustry] = useState("All");

  const industries = useMemo(
    () => ["All", ...Array.from(new Set(RESUME_EXAMPLES.map((item) => item.industry)))],
    []
  );

  const filtered = useMemo(
    () =>
      industry === "All"
        ? RESUME_EXAMPLES
        : RESUME_EXAMPLES.filter((item) => item.industry === industry),
    [industry]
  );

  return (
    <main className="cs-public-page">
      <section className="cs-public-hero">
        <div className="cs-public-container">
          <span className="section-eyebrow">RESUME EXAMPLES BY ROLE</span>
          <h1>Proven resume examples for every career stage.</h1>
          <p>
            Explore real-world role summaries, achievement phrasing, and skill
            sets—then start your own version directly in Resume Studio.
          </p>
        </div>
      </section>

      <section className="cs-public-section">
        <div className="cs-public-container">
          <div className="resume-filter-list">
            {industries.map((item) => (
              <button
                key={item}
                type="button"
                className={`resume-filter ${industry === item ? "active" : ""}`}
                onClick={() => setIndustry(item)}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="cs-public-grid">
            {filtered.map((example) => (
              <article className="cs-public-card" key={example.slug}>
                <span className="resume-template-category">{example.industry}</span>
                <h2 style={{ marginTop: 8 }}>{example.title}</h2>
                <p style={{ fontSize: 12, color: "#64748b", marginBottom: 10 }}>
                  {example.experienceLevel}
                </p>
                <p>{example.summary}</p>

                <div className="resume-skill-chips" style={{ marginTop: 14 }}>
                  {example.skills.slice(0, 5).map((skill) => (
                    <span key={skill}>{skill}</span>
                  ))}
                </div>

                <div className="cs-public-cta-actions" style={{ marginTop: 20 }}>
                  <Link
                    href={`/candidate/resume?example=${example.slug}`}
                    className="primary-btn"
                  >
                    Start from Example <ArrowRight size={15} />
                  </Link>
                  <Link href={`/resume-examples/${example.slug}`} className="secondary-btn">
                    <FileText size={15} /> Inspect
                  </Link>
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
