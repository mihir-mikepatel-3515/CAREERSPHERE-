import Footer from "@/app/components/layout/Footer";

export const metadata = {
  title: "Privacy Policy | CareerSphere",
  description: "How CareerSphere uses account, profile, job-search, cookie, AI, and uploaded-file data.",
};

export default function PrivacyPage() {
  return (
    <main className="cs-public-page">
      <section className="cs-public-hero">
        <div className="cs-public-container">
          <span className="section-eyebrow">LEGAL</span>
          <h1>Privacy Policy</h1>
          <p>CareerSphere uses account data to provide your career workspace, job search, applications, and alerts.</p>
          <p>Last updated: 17 December 2026</p>
        </div>
      </section>

      <section className="cs-public-section">
        <div className="cs-public-container cs-legal-card">
          <h2>1. Information and purpose</h2>
          <p>When you create an account, CareerSphere processes your name, email, sign-in state, profile information, saved searches, saved jobs, applications, and any files you choose to upload. Supabase Auth, Postgres, and private Storage provide these account features. Row Level Security restricts account records to their owner and authorized administrators.</p>
          <p>We use this information to authenticate you, show your saved profile and career records, search listings, send job alerts you request, protect the service, and respond to support requests. Do not upload information you are not authorized to provide.</p>

          <h2>2. Browser storage and consent</h2>
          <p>Necessary cookies keep your Supabase sign-in session and protect requests. CareerSphere also keeps working copies, drafts, display preferences, and a retry queue in browser storage so the workspace can work between saves and while briefly offline. These copies are synchronized to your Supabase account when connected; they are not a separate account or authentication system. Profile photos may use IndexedDB in your browser.</p>
          <p>Optional diagnostics are sent to Sentry only when you accept them. You can change this choice from the Privacy settings button. The consent choice is stored in a first-party cookie.</p>

          <h2>3. AI processing and service providers</h2>
          <p>If you request AI writing or profile extraction, the text and files needed for that feature are sent to the AI provider configured by the service. Job-alert email is sent through Resend when you enable an alert. These providers process data to return the feature you requested. Avoid entering sensitive personal information into optional AI prompts.</p>

          <h2>4. Resumes, applications, and retention</h2>
          <p>Uploaded resumes are held in a private per-account storage folder and are available to you through signed download links. Applications retain a snapshot of the job details so your records remain useful if the original listing is removed. You can manage saved jobs, searches, alerts, applications, and profile information from your account.</p>
          <p>When you delete your account, CareerSphere removes its associated Auth record and cascading account rows, and explicitly removes your stored resume files. Some provider-side delivery records or backups may remain for the period set by the relevant provider or required by law.</p>

          <h2>5. Your choices and rights</h2>
          <p>You can access and update your profile, export or import supported account data, unsubscribe from a job alert with one click, and request account deletion in Settings. Depending on where you live, laws such as the GDPR or India’s Digital Personal Data Protection Act may provide additional rights, including access, correction, erasure, portability, withdrawal of consent, or grievance redressal. Contact CareerSphere through the <a href="/contact">Contact page</a> to make a request or ask how the service applies to your situation.</p>

          <h2>6. Security and changes</h2>
          <p>CareerSphere uses access controls, private storage, rate limits, and transport security to protect data. No online service can promise absolute security. This policy may change as the service changes; the updated date above identifies the current version.</p>
        </div>
      </section>
      <Footer />
    </main>
  );
}
