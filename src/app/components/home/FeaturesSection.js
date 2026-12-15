import Link from "next/link";

const features = [
  {
    icon: "✦",
    title: "Master Profile + AI Approval",
    text: "Paste notes or upload a PDF/DOCX CV. Review, clarify, and approve every suggestion before it enters your career profile.",
    href: "/candidate/profile",
    cta: "Open Master Profile",
  },
  {
    icon: "▤",
    title: "Multi-Version Resume Studio",
    text: "Switch across 25 ATS-aware templates, reorder sections, tailor versions per job, and export PDF, Word, or TXT.",
    href: "/templates",
    cta: "Browse Templates",
  },
  {
    icon: "✉",
    title: "Cover Letter Studio",
    text: "Generate structured cover letters grounded in your approved profile and matched to your resume accent colors.",
    href: "/cover-letter-examples",
    cta: "See Examples",
  },
  {
    icon: "▧",
    title: "Portfolio & Job Discovery",
    text: "Publish a clean online portfolio, inspect job compatibility breakdowns, and organize applications in one workspace.",
    href: "/jobs",
    cta: "Explore Roles",
  },
];

export default function FeaturesSection() {
  return (
    <section className="cs-home-band cs-home-band-soft">
      <div className="cs-home-inner">
        <div className="section-heading">
          <span className="section-eyebrow">EVERYTHING IN ONE PLACE</span>
          <h2>Tools to move your career forward</h2>
          <p>
            Build your verified professional presence and organize every job
            application with CareerSphere.
          </p>
        </div>

        <div className="cs-home-grid-4">
          {features.map((feature) => (
            <article key={feature.title} className="cs-home-card">
              <span className="cs-home-icon" aria-hidden="true">
                {feature.icon}
              </span>
              <h3>{feature.title}</h3>
              <p>{feature.text}</p>
              <Link href={feature.href} className="cs-home-card-link">
                {feature.cta} →
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
