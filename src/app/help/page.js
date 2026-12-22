import Link from "next/link";
import Footer from "@/app/components/layout/Footer";

export const metadata = {
  title: "Help & Support",
  description:
    "Get help building your resume or CV, exporting PDFs, and searching jobs on CareerSphere.",
};

export default function HelpPage() {
  return (
    <main className="cs-public-page">
      <section className="cs-public-hero">
        <div className="cs-public-container">
          <span className="section-eyebrow">HELP & SUPPORT</span>
          <h1>Quick answers for building your resume, CV, and job search.</h1>
          <p>
            Follow these short guides or reach out to our team if you need
            assistance with your account.
          </p>
        </div>
      </section>

      <section className="cs-public-section">
        <div className="cs-public-container cs-public-grid">
          <article className="cs-public-card">
            <h2>Building a Resume or CV</h2>
            <p>
              Choose any design from the template gallery, update your details
              directly or via the Dashboard AI assistant, and export a clean A4
              PDF anytime.
            </p>
            <Link href="/templates">Browse Templates →</Link>
          </article>

          <article className="cs-public-card">
            <h2>Managing Saved Documents</h2>
            <p>
              All your saved resumes and CVs live directly on your Candidate
              Dashboard under My Documents, where you can preview, edit, print
              to PDF, or delete drafts.
            </p>
            <Link href="/candidate/dashboard">Open Dashboard →</Link>
          </article>

          <article className="cs-public-card">
            <h2>Need Direct Support?</h2>
            <p>
              Have a question about your account, password reset, or job
              listings? Send us a message through the Contact page.
            </p>
            <Link href="/contact">Contact Support →</Link>
          </article>
        </div>
      </section>

      <Footer />
    </main>
  );
}
