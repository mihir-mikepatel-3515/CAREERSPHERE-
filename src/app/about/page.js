import Link from "next/link";
import Footer from "@/app/components/layout/Footer";

export const metadata = {
  title: "About Us | CareerSphere",
  description:
    "Learn how CareerSphere helps candidates organize their career profile, build resumes, and explore opportunities.",
};

export default function AboutPage() {
  return (
    <main className="cs-public-page">
      <section className="cs-public-hero">
        <div className="cs-public-container">
          <span className="section-eyebrow">ABOUT CAREERSPHERE</span>
          <h1>Your career story, structured in one place.</h1>
          <p>
            CareerSphere helps candidates turn scattered work history, projects,
            and skills into an approved Master Career Profile—ready for tailored
            resumes, portfolios, and job discovery.
          </p>
        </div>
      </section>

      <section className="cs-public-section">
        <div className="cs-public-container cs-public-grid">
          <article className="cs-public-card">
            <h2>Human-Reviewed AI Extraction</h2>
            <p>
              Paste career notes or upload a PDF/DOCX CV. CareerSphere proposes
              structured updates without overwriting your profile until you
              review and approve them.
            </p>
          </article>

          <article className="cs-public-card">
            <h2>Milestone-Driven Career Tools</h2>
            <p>
              Reach 60% profile completion to unlock the Resume Builder with all
              templates, and 80% completion to unlock your Portfolio Studio.
            </p>
          </article>

          <article className="cs-public-card">
            <h2>India & Global Job Discovery</h2>
            <p>
              Search and filter demo opportunities across India, international
              hubs, and remote roles, save favorites, and track applications.
            </p>
          </article>
        </div>

        <div className="cs-public-container cs-public-cta">
          <div>
            <h2>Ready to build your career profile?</h2>
            <p>Start manually, paste career text, or upload your existing CV.</p>
          </div>
          <div className="cs-public-cta-actions">
            <Link href="/register" className="primary-btn">
              Get Started →
            </Link>
            <Link href="/jobs" className="secondary-btn">
              Explore Jobs
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
