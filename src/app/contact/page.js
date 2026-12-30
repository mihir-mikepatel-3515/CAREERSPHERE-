"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Footer from "@/app/components/layout/Footer";
import ContactSection from "@/app/components/layout/ContactSection";

export default function ContactPage() {

  const [contact,setContact] = useState(null);
  useEffect(() => {
    fetch("/api/contact/settings",{cache:"no-store"})
      .then(response => response.ok ? response.json() : null)
      .then(data => setContact(data?.settings || null))
      .catch(() => setContact(null));
  }, []);

  return (
    <main className="cs-public-page">
      <section className="cs-public-hero">
        <div className="cs-public-container">
          <span className="section-eyebrow">SUPPORT & FEEDBACK</span>
          <h1>Contact {contact?.siteName || "CareerSphere"}</h1>
          {contact?.introduction && <p>{contact.introduction}</p>}
          {contact?.supportEmail && <a href={"mailto:" + contact.supportEmail}>{contact.supportEmail}</a>}
          <p>
            Have questions about your Master Profile, AI extraction, or Resume
            Builder? Reach out to our team below.
          </p>
        </div>
      </section>

      <section className="cs-public-section">
        <div className="cs-public-container">
          <ContactSection />
          <aside className="cs-public-card cs-contact-info">
            <h2>Quick Help</h2>
            <p>
              Looking to update your profile, switch resume templates, or review
              your saved jobs? Jump straight into your workspace.
            </p>
            <div className="cs-contact-links">
              <Link href="/candidate/dashboard">Candidate Dashboard →</Link>
              <Link href="/candidate/profile">Master Career Profile →</Link>
              <Link href="/jobs">Browse Jobs →</Link>
              <Link href="/privacy">Privacy Policy →</Link>
            </div>
          </aside>
        </div>
      </section>

      <Footer />
    </main>
  );
}
