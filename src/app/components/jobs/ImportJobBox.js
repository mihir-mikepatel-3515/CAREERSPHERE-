"use client";
import VoiceInput from "@/app/components/speech/VoiceInput";

import { publicListingUrl } from "@/lib/jobs/external-links.mjs";
import { useState } from "react";
import { BriefcaseBusiness, ChevronDown, ChevronUp } from "lucide-react";
import JobTailoringPanel from "./JobTailoringPanel";

export default function ImportJobBox() {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [applyUrl, setApplyUrl] = useState("");
  const [description, setDescription] = useState("");
  const [importedJob, setImportedJob] = useState(null);

  function handleAnalyze(event) {
    event.preventDefault();
    if (!title.trim() || !description.trim()) return;
    setImportedJob({
      id: `EXT-${Date.now()}`,
      title: title.trim(),
      company: company.trim() || "External Employer",
      location: "External Listing",
      sourceName: "Imported Job",
      applyUrl: publicListingUrl(applyUrl.trim()),
      description: description.trim(),
      skills: [],
    });
  }

  return (
    <section
      aria-label="Import external job"
      style={{
        maxWidth: 1180,
        margin: "12px auto 0",
        padding: "0 20px",
      }}
    >
      <div
        style={{
          border: "1px solid var(--border-subtle)",
          borderRadius: 12,
          background: "var(--bg-surface)",
          padding: 14,
        }}
      >
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          style={{
            display: "flex",
            width: "100%",
            justifyContent: "space-between",
            alignItems: "center",
            background: "transparent",
            border: 0,
            color: "var(--text-primary)",
            fontWeight: 600,
            fontSize: 15,
            cursor: "pointer",
            padding: 0,
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <BriefcaseBusiness size={17} />
            Have a specific job URL or description? Import &amp; tailor for it
          </span>
          {open ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
        </button>

        {open && (
          <form onSubmit={handleAnalyze} style={{ display: "grid", gap: 10, marginTop: 12 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
              <input
                aria-label="Imported job title"
                placeholder="Job Title (required)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                style={{ padding: "9px 11px", borderRadius: 8, border: "1px solid var(--border-subtle)", background: "var(--input-bg)", color: "var(--text-primary)" }}
              />
              <input
                aria-label="Imported company"
                placeholder="Company Name"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                style={{ padding: "9px 11px", borderRadius: 8, border: "1px solid var(--border-subtle)", background: "var(--input-bg)", color: "var(--text-primary)" }}
              />
              <input
                aria-label="Imported job URL"
                type="url"
                placeholder="Original Job Posting URL (optional)"
                value={applyUrl}
                onChange={e=>{setApplyUrl(e.target.value);e.target.setCustomValidity(e.target.value && !publicListingUrl(e.target.value) ? "Enter a public job posting URL." : "");}}
                style={{ padding: "9px 11px", borderRadius: 8, border: "1px solid var(--border-subtle)", background: "var(--input-bg)", color: "var(--text-primary)" }}
              />
            </div>
            <VoiceInput multiline ariaLabel="Voice Input for imported job description">
              <textarea
                aria-label="Imported job description"
                rows={4}
                placeholder="Paste the job description or requirements here…"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                style={{ padding: "9px 11px", borderRadius: 8, border: "1px solid var(--border-subtle)", background: "var(--input-bg)", color: "var(--text-primary)", font: "inherit" }}
              />
            </VoiceInput>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="submit" className="primary-btn">
                Analyze Match &amp; Prepare Documents
              </button>
              {importedJob && (
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => {
                    setImportedJob(null);
                    setTitle("");
                    setCompany("");
                    setApplyUrl("");
                    setDescription("");
                  }}
                >
                  Clear
                </button>
              )}
            </div>
            {importedJob && <JobTailoringPanel job={importedJob} />}
          </form>
        )}
      </div>
    </section>
  );
}
