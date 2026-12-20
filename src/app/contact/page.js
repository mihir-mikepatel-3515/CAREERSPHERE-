"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Footer from "@/app/components/layout/Footer";
import { useToast } from "@/context/ToastContext";

export default function ContactPage() {
  const toast = useToast();
  const [contact,setContact] = useState(null);
  useEffect(() => {
    fetch("/api/contact/settings",{cache:"no-store"})
      .then(response => response.ok ? response.json() : null)
      .then(data => setContact(data?.settings || null))
      .catch(() => setContact(null));
  }, []);
  const [form, setForm] = useState({
    name: "",
    email: "",
    topic: "Account & Profile",
    message: "",
  });
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setSubmitted(false);
    setError("");
  }

  const [sending,setSending] = useState(false);
  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    const cleanName = form.name.trim();
    const cleanEmail = form.email.trim();
    const cleanMsg = form.message.trim();

    if (!cleanName || cleanName.length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!cleanMsg || cleanMsg.length < 10) {
      setError("Please enter a message (at least 10 characters).");
      return;
    }

    if (sending) return;
    setSending(true);
    try {
      const response = await fetch("/api/contact", {
        method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(form),
      });
      if (!response.ok) {
        const result = await response.json();
        setError(result.message || "Could not send your request.");
        return;
      }
    } catch {
      setError("Unable to connect. Your draft is still here.");
      return;
    } finally {
      setSending(false);
    }

    setSubmitted(true);
    toast.success("Message saved! Thanks for contacting CareerSphere.");
    setForm({
      name: "",
      email: "",
      topic: "Account & Profile",
      message: "",
    });
  }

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
        <div className="cs-public-container cs-contact-layout">
          <div className="cs-public-card">
            <h2>Send us a message</h2>
            <form className="cs-contact-form" onSubmit={handleSubmit}>
              <label htmlFor="contact-name">
                Full Name
                <input
                  id="contact-name"
                  type="text"
                  name="name"
                  autoComplete="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="Enter your name"
                  required
                />
              </label>

              <label htmlFor="contact-email">
                Email Address
                <input
                  id="contact-email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="you@example.com"
                  required
                />
              </label>

              <label htmlFor="contact-topic">
                Topic
                <select id="contact-topic" name="topic" value={form.topic} onChange={handleChange}>
                  <option value="Account & Profile">Account & Profile</option>
                  <option value="AI CV Extraction">AI CV Extraction</option>
                  <option value="Resume & Portfolio Builder">
                    Resume & Portfolio Builder
                  </option>
                  <option value="Job Discovery">Job Discovery</option>
                  <option value="Other">Other</option>
                </select>
              </label>

              <label htmlFor="contact-message">
                Message
                <textarea
                  id="contact-message"
                  name="message"
                  rows={5}
                  value={form.message}
                  onChange={handleChange}
                  placeholder="How can we help?"
                  required
                />
              </label>

              <button type="submit" disabled={sending} className="primary-btn">
                Send Message →
              </button>

              {error && (
                <p className="cs-contact-error" role="alert">
                  {error}
                </p>
              )}

              {submitted && (
                <p className="cs-contact-success" role="status">
                  Thank you for reaching out. Your request is in the support inbox.
                </p>
              )}
            </form>
          </div>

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
