import Footer from "@/app/components/layout/Footer";

export const metadata = {
  title: "Privacy Policy | CareerSphere",
  description:
    "How CareerSphere handles candidate profile data, browser storage, and AI extraction requests.",
};

export default function PrivacyPage() {
  return (
    <main className="cs-public-page">
      <section className="cs-public-hero">
        <div className="cs-public-container">
          <span className="section-eyebrow">LEGAL</span>
          <h1>Privacy Policy</h1>
          <p>
            Understand how your career profile, uploaded documents, and browser
            storage work in CareerSphere.
          </p>
        </div>
      </section>

      <section className="cs-public-section">
        <div className="cs-public-container cs-legal-card">
          <h2>1. Local Browser Storage</h2>
          <p>
            In the current development release, your account session, approved
            Master Career Profile, drafts, saved jobs, and demo applications are
            stored locally in your browser&apos;s <code>localStorage</code> and{" "}
            <code>IndexedDB</code> (for profile photos).
          </p>

          <h2>2. AI Profile Extraction</h2>
          <p>
            When you choose to analyze career text or upload a PDF/DOCX CV, the
            submitted content is sent to the server-side{" "}
            <code>/api/profile/extract</code> endpoint and processed with the
            configured Google Gemini model to generate structured profile
            suggestions.
          </p>

          <h2>3. User Review & Control</h2>
          <p>
            AI-generated suggestions remain pending until you explicitly review,
            edit, approve, or reject them. Deleted profile records are kept in
            your local recovery list until you restore or clear browser data.
          </p>
        </div>
      </section>

      <Footer />
    </main>
  );
}
