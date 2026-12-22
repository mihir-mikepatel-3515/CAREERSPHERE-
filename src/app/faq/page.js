import Link from "next/link";
import Footer from "@/app/components/layout/Footer";

export const metadata = {
  title: "Frequently Asked Questions",
  description:
    "Common questions about CareerSphere Resume Builder, CV Builder, PDF exports, and Job Search.",
};

const FAQS = [
  {
    q: "Can I preview Resume and CV templates without signing in?",
    a: "Yes. You can explore the interactive sample editor and preview all public Resume and CV templates before creating an account.",
  },
  {
    q: "How does the Dashboard AI assistant handle my personal details?",
    a: "The AI extracts and organizes your career details into a review preview. Nothing is saved to your profile or documents until you explicitly approve it.",
  },
  {
    q: "How do I download my Resume or CV as a PDF?",
    a: "Open your document in the Resume Builder, CV Builder, or Dashboard My Documents section and click Download PDF to print or save a clean A4 PDF.",
  },
  {
    q: "Where do my saved resumes and CVs appear?",
    a: "All saved resumes and CVs are listed directly on your Candidate Dashboard under My Documents for quick preview, editing, PDF download, and deletion.",
  },
  {
    q: "Are my saved documents private?",
    a: "Yes. Your account data and saved documents are isolated to your authenticated candidate session.",
  },
];

export default function FaqPage() {
  return (
    <main className="cs-public-page">
      <section className="cs-public-hero">
        <div className="cs-public-container">
          <span className="section-eyebrow">FAQ</span>
          <h1>Frequently Asked Questions</h1>
          <p>
            Clear answers about CareerSphere&apos;s Resume Builder, CV Builder,
            and Job Search tools.
          </p>
        </div>
      </section>

      <section className="cs-public-section">
        <div className="cs-public-container cs-public-grid">
          {FAQS.map((item) => (
            <article className="cs-public-card" key={item.q}>
              <h2>{item.q}</h2>
              <p>{item.a}</p>
            </article>
          ))}
          <article className="cs-public-card">
            <h2>Still have a question?</h2>
            <p>Visit Help &amp; Support or send us a message directly.</p>
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 8 }}>
              <Link href="/help">Help &amp; Support →</Link>
              <Link href="/contact">Contact Us →</Link>
            </div>
          </article>
        </div>
      </section>

      <Footer />
    </main>
  );
}
