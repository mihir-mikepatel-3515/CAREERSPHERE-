"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Globe } from "lucide-react";

import PortfolioPreview from "@/app/components/portfolio/PortfolioPreview";
import { resolvePortfolioTemplateId } from "@/data/portfolioTemplates";
import {
  decodePortfolioShareHash,
  getPublicPortfolioBySlug,
} from "@/services/portfolioService";
import Footer from "@/app/components/layout/Footer";

function PublicPortfolioContent() {
  const params = useParams();
  const slug = Array.isArray(params?.slug) ? params.slug[0] : params?.slug;

  const [entry, setEntry] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(async() => {
      if(/^site-[a-f0-9-]{36}$/.test(slug)){
        const entry=await fetch("/api/portfolio?slug="+encodeURIComponent(slug),{cache:"no-store",signal:AbortSignal.timeout(15000)}).then(r=>r.ok?r.json():null).catch(()=>null);
        if(!cancelled){setEntry(entry);setLoaded(true)}
        return;
      }
      if (cancelled) return;
      const localEntry = getPublicPortfolioBySlug(slug);
      if (localEntry) {
        setEntry(localEntry);
      } else if (typeof window !== "undefined") {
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
            <div
              className="cs-public-card"
              style={{ maxWidth: 640, margin: "40px auto", textAlign: "center" }}
            >
              <Globe size={34} style={{ color: "#2563eb", margin: "0 auto 12px" }} />
              <h2>Public portfolio not found</h2>
              <p style={{ marginTop: 10 }}>
                Check the shared link. This portfolio may have been unpublished.
              </p>
              <div
                className="cs-public-cta-actions"
                style={{ justifyContent: "center", marginTop: 22 }}
              >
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
    <PortfolioPreview
      profile={entry.profile}
      template={resolvePortfolioTemplateId(entry.template)}
      customizations={entry.customizations}
      isLiveSite
    />
  );
}

/**
 * Shared public live portfolio renderer for `/p/[slug]` and `/portfolio/[slug]`.
 */
export default function PublicPortfolioClient() {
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
