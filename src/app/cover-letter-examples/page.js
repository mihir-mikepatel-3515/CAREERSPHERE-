import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { COVER_LETTER_EXAMPLES } from "@/data/examplesData";
import Footer from "@/app/components/layout/Footer";

export const metadata = {
  title: "Cover Letter Examples",
  description:
    "Browse role-specific cover letter examples and writing guidance, then customize yours in Cover Letter Studio.",
};

export default function CoverLetterExamplesPage() {
  return (
    <main className="cs-public-page">
      <section className="cs-public-hero">
        <div className="cs-public-container">
          <span className="section-eyebrow">COVER LETTER EXAMPLES</span>
          <h1>Clear, persuasive cover letters matched to your resume.</h1>
          <p>
            Review structured opening, impact, and closing paragraphs—then start
            your own letter in Cover Letter Studio using your Master Profile.
          </p>
        </div>
      </section>

      <section className="cs-public-section">
        <div className="cs-public-container">
          <div className="cs-public-grid">
            {COVER_LETTER_EXAMPLES.map((item) => (
              <article className="cs-public-card" key={item.id}>
                <span className="resume-template-category">{item.industry}</span>
                <h2 style={{ marginTop: 8 }}>{item.title}</h2>
                <p style={{ fontSize: 12, color: "#64748b", marginBottom: 12 }}>
                  Target: {item.jobTitle} · {item.companyName}
                </p>

                <p style={{ marginBottom: 10 }}>{item.opening}</p>
                <p style={{ marginBottom: 10 }}>{item.body}</p>
                <p>{item.closing}</p>

                <div className="cs-public-cta-actions" style={{ marginTop: "auto", paddingTop: 20 }}>
                  <Link
                    href={`/candidate/cover-letters?example=${item.id}`}
                    className="primary-btn"
                  >
                    Use in Cover Letter Studio <ArrowRight size={15} />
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
