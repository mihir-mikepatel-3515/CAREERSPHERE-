"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Check, Copy, Globe } from "lucide-react";

import PortfolioPreview from "@/app/components/portfolio/PortfolioPreview";
import {
  decodePortfolioShareHash,
  getPublicPortfolioBySlug,
  getShareablePortfolioUrl,
} from "@/services/portfolioService";
import Footer from "@/app/components/layout/Footer";

function PublicPortfolioContent() {
  const params = useParams();
  const slug = Array.isArray(params?.slug) ? params.slug[0] : params?.slug;

  const [entry, setEntry] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const localEntry = getPublicPortfolioBySlug(slug);
      if (localEntry) {
        setEntry(localEntry);
      } else {
        const hashEntry = decodePortfolioShareHash(window.location.hash);
        if (hashEntry) {
          setEntry({ ...hashEntry, slug });
        }
      }
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  function handleCopyLink() {
    if (typeof window === "undefined" || !entry) return;
    const shareUrl =
      getShareablePortfolioUrl({ ...entry, slug }, window.location.origin) ||
      window.location.href;
    navigator.clipboard?.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    });
  }

  if (!loaded) {
    return (
      <main className="cs-public-page">
        <div className="cs-public-container" style={{ padding: "48px 24px" }}>
          Loading live portfolio website...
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
              <Globe size={34} style={{ color: "#2563eb", margin: "0 auto 12px" }} />
              <h2>Public portfolio not found</h2>
              <p style={{ marginTop: 10 }}>
                Open this URL using the shared live link from Portfolio Studio,
                or publish your portfolio in this browser first.
              </p>
              <div className="cs-public-cta-actions" style={{ justifyContent: "center", marginTop: 22 }}>
                <Link href="/candidate/portfolio" className="primary-btn">
                  Open Portfolio Studio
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
    <main className="cs-pf-live-shell">
      <div className="cs-pf-creator-bar" role="region" aria-label="Portfolio controls">
        <Link href="/candidate/portfolio" className="cs-pf-bar-link">
          <ArrowLeft size={14} /> Studio Editor
        </Link>

        <div className="cs-pf-bar-actions">
          <button type="button" onClick={handleCopyLink} className="cs-pf-bar-btn is-primary">
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? "Live Link Copied!" : "Copy Live Website Link"}
          </button>
        </div>
      </div>

      <PortfolioPreview
        profile={entry.profile}
        template={entry.template}
        customizations={entry.customizations}
        isLiveSite
      />
    </main>
  );
}

export default function PublicPortfolioSlugPage() {
  return (
    <Suspense
      fallback={
        <main className="cs-public-page">
          <div className="cs-public-container" style={{ padding: "48px 24px" }}>
            Loading live portfolio website...
          </div>
        </main>
      }
    >
      <PublicPortfolioContent />
    </Suspense>
  );
}
