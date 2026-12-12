import Footer from "@/app/components/layout/Footer";

export const metadata = {
  title: "Terms of Use | CareerSphere",
  description: "Terms of use for the CareerSphere web application.",
};

export default function TermsPage() {
  return (
    <main className="cs-public-page">
      <section className="cs-public-hero">
        <div className="cs-public-container">
          <span className="section-eyebrow">LEGAL</span>
          <h1>Terms of Use</h1>
          <p>
            Guidelines for using CareerSphere&apos;s profile, resume, portfolio,
            and demo job features.
          </p>
        </div>
      </section>

      <section className="cs-public-section">
        <div className="cs-public-container cs-legal-card">
          <h2>1. Preview & Demonstration Scope</h2>
          <p>
            Job listings and application submissions in this build use sample
            data stored locally in your browser and do not contact external
            employers.
          </p>

          <h2>2. Accuracy of Profile Information</h2>
          <p>
            You are responsible for verifying all career dates, qualifications,
            and skills—including any suggestions extracted by AI—before exporting
            resumes or publishing portfolios.
          </p>

          <h2>3. Acceptable Use</h2>
          <p>
            Uploaded CVs must be valid PDF or DOCX files within the 10 MB size
            limit and contain only information you are authorized to submit.
          </p>
        </div>
      </section>

      <Footer />
    </main>
  );
}
