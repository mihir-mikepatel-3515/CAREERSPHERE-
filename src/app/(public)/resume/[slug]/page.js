"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Download, FileText } from "lucide-react";

import { getPublicResumeBySlug } from "@/services/resumeService";
import ResumeDocumentView from "@/app/components/resume/ResumeDocumentView";
import Footer from "@/app/components/layout/Footer";

function PublicResumeContent() {
  const params = useParams();
  const slug = Array.isArray(params?.slug) ? params.slug[0] : params?.slug;

  const [entry, setEntry] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    queueMicrotask(() => {
      setEntry(getPublicResumeBySlug(slug));
      setLoaded(true);
    });
  }, [slug]);

  if (!loaded) {
    return (
      <main className="cs-public-page">
        <div className="cs-public-container" style={{ padding: "48px 24px" }}>
          Loading resume preview...
        </div>
      </main>
    );
  }

  if (!entry) {
    return (
      <main className="cs-public-page">
        <section className="cs-public-section">
          <div className="cs-public-container">
            <div className="cs-public-card" style={{ maxWidth: 640, margin: "40px auto", textAlign: "center" }}>
              <FileText size={34} style={{ color: "#2563eb", margin: "0 auto 12px" }} />
              <h2>Shared resume preview not found in this browser</h2>
              <p style={{ marginTop: 10 }}>
                Shareable resume previews in this frontend release are stored
                locally in the creator&apos;s browser. Open Resume Studio and click{" "}
                <strong>Share Link</strong> to publish locally.
              </p>
              <div className="cs-public-cta-actions" style={{ justifyContent: "center", marginTop: 22 }}>
                <Link href="/candidate/resume" className="primary-btn">
                  Open Resume Studio
                </Link>
                <Link href="/" className="secondary-btn">
                  Back to Home
                </Link>
              </div>
            </div>
          </div>
        </section>
        <Footer />
      </main>
    );
  }

  return (
    <main className="cs-public-page">
      <div className="cs-public-container" style={{ padding: "28px 24px 60px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
            marginBottom: 20,
          }}
        >
          <Link href="/candidate/resume" className="cs-studio-back">
            <ArrowLeft size={16} /> Back to Resume Studio
          </Link>

          <button
            type="button"
            className="cs-studio-primary"
            onClick={() => window.print()}
          >
            <Download size={16} /> Print / Save as PDF
          </button>
        </div>

        <div className="resume-full-preview-area resume-export-sheet-wrap" style={{ borderRadius: 16 }}>
          <ResumeDocumentView
            template={entry.resume?.selectedTemplate || "classic"}
            profile={entry.profile}
            customization={entry.resume?.customization || {}}
          />
        </div>
      </div>

      <div className="resume-print-sheet" aria-hidden="true">
        <ResumeDocumentView
          template={entry.resume?.selectedTemplate || "classic"}
          profile={entry.profile}
          customization={entry.resume?.customization || {}}
        />
      </div>
      <Footer />
    </main>
  );
}

export default function PublicResumeSlugPage() {
  return (
    <Suspense
      fallback={
        <main className="cs-public-page">
          <div className="cs-public-container" style={{ padding: "48px 24px" }}>
            Loading resume preview...
          </div>
        </main>
      }
    >
      <PublicResumeContent />
    </Suspense>
  );
}
