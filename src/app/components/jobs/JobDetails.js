
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import {
  ArrowLeft,
  Bookmark,
  MapPin,
  BriefcaseBusiness,
  Wallet,
  Clock3,
  Send,
  CheckCircle2,
  X,
} from "lucide-react";

import {
  isJobSaved,
  toggleSavedJob,
  hasAppliedToJob,
  saveApplication,
} from "@/lib/storage";

import { getCurrentMember } from "@/lib/memberAuth";
import { getProfileData } from "@/lib/profileManager";

import styles from "./JobFinder.module.css";

export default function JobDetails({ job, basePath = "/candidate/jobs" }) {
  const router = useRouter();

  const [saved, setSaved] = useState(false);
  const [applied, setApplied] = useState(false);
  const [showApplyForm, setShowApplyForm] = useState(false);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    coverLetter: "",
    consent: false,
  });

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) return;

      setSaved(isJobSaved(job.id));
      setApplied(hasAppliedToJob(job.id));

      const profile = getProfileData();
      const personal = profile?.personalInfo || {};

      setForm((current) => ({
        ...current,
        fullName: personal.fullName || "",
        email: personal.email || "",
        phone: personal.mobile || "",
      }));
    });

    return () => {
      cancelled = true;
    };
  }, [job.id]);

  function handleSave() {
    if (!getCurrentMember()) {
      router.push(`/signin?next=${encodeURIComponent(`${basePath}/${job.id}`)}`);
      return;
    }

    const result = toggleSavedJob(job);
    setSaved(result.saved);

    setMessage(
      result.saved
        ? "Job saved to your list."
        : "Job removed from your saved list."
    );
  }

  function updateForm(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function handleApply(event) {
    event.preventDefault();
    setMessage("");

    if (!form.fullName.trim() || !form.email.trim()) {
      setMessage("Please enter your name and email address.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setMessage("Please enter a valid email address.");
      return;
    }

    if (!form.consent) {
      setMessage("Please confirm the demo application consent.");
      return;
    }

    setSubmitting(true);

    const result = saveApplication({
      jobId: job.id,
      jobTitle: job.title,
      company: job.company,
      location: job.location,
      employmentType: job.employmentType,
      workMode: job.workMode,
      salary: job.salary,
      applicant: {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
      },
      coverLetter: form.coverLetter.trim(),
    });

    setSubmitting(false);

    if (!result.success) {
      if (result.application) {
        setApplied(true);
        setMessage("You already have an application record for this job.");
      } else {
        setMessage(result.message || "Unable to save application.");
      }
      return;
    }

    setApplied(true);
    setShowApplyForm(false);
    setMessage("Your demo application record has been saved.");

    router.push("/candidate/applications");
  }

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <Link href={basePath} className={styles.backLink}>
          <ArrowLeft size={17} />
          Back to job search
        </Link>

        <article className={styles.detailsCard}>
          <span className={styles.demoBadge}>DEMO LISTING</span>

          <div className={styles.detailsCompanyLogo}>
            {job.company?.charAt(0)?.toUpperCase() || "C"}
          </div>

          <h1 className={styles.detailsTitle}>{job.title}</h1>
          <h2 className={styles.detailsCompany}>{job.company}</h2>

          <div className={styles.detailsMeta}>
            <span><MapPin size={16} />{job.location}</span>
            <span><BriefcaseBusiness size={16} />{job.experience}</span>
            <span><Clock3 size={16} />{job.employmentType}</span>
            <span><Wallet size={16} />{job.salary}</span>
          </div>

          <div className={styles.tagRow}>
            <span className={styles.tag}>{job.workMode}</span>
            <span className={styles.tag}>{job.category}</span>

            {(job.skills || []).map((skill) => (
              <span className={styles.skillTag} key={skill}>
                {skill}
              </span>
            ))}
          </div>

          <div className={styles.detailsActions}>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={() => {
                if (!getCurrentMember()) {
                  router.push(`/signin?next=${encodeURIComponent(`${basePath}/${job.id}`)}`);
                  return;
                }

                if (applied) {
                  router.push("/candidate/applications");
                } else {
                  setShowApplyForm(true);
                  setMessage("");
                }
              }}
            >
              {applied ? (
                <CheckCircle2 size={17} />
              ) : (
                <Send size={17} />
              )}
              {applied ? "View application" : "Apply (Demo)"}
            </button>

            <button
              type="button"
              className={styles.secondaryButton}
              onClick={handleSave}
            >
              <Bookmark
                size={17}
                fill={saved ? "currentColor" : "none"}
              />
              {saved ? "Saved job" : "Save this job"}
            </button>
          </div>

          {message && (
            <p className={styles.applicationMessage} role="status">
              {message}
            </p>
          )}

          <div className={styles.detailsSection}>
            <h3>About this role</h3>
            <p>{job.description}</p>
          </div>

          <div className={styles.detailsSection}>
            <h3>Responsibilities</h3>
            <ul>
              {(job.responsibilities || []).map((item, index) => (
                <li key={`${item}-${index}`}>{item}</li>
              ))}
            </ul>
          </div>

          <div className={styles.detailsSection}>
            <h3>Requirements</h3>
            <ul>
              {(job.requirements || []).map((item, index) => (
                <li key={`${item}-${index}`}>{item}</li>
              ))}
            </ul>
          </div>

          <div className={styles.demoWarning}>
            This is sample job data. The demo application is stored only
            in your CareerSphere browser data. It is not sent to the
            employer. Live job feeds and employer submission require
            backend and job-provider integration.
          </div>
        </article>
      </div>

      {showApplyForm && (
        <div
          className={styles.applyModalOverlay}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowApplyForm(false);
            }
          }}
        >
          <section
            className={styles.applyModal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="apply-modal-title"
          >
            <header className={styles.applyModalHeader}>
              <div>
                <span className={styles.eyebrow}>DEMO APPLICATION</span>
                <h2 id="apply-modal-title">Apply for {job.title}</h2>
                <p>{job.company}</p>
              </div>

              <button
                type="button"
                onClick={() => setShowApplyForm(false)}
                aria-label="Close application form"
              >
                <X size={21} />
              </button>
            </header>

            <form onSubmit={handleApply} className={styles.applyForm}>
              <label>
                Full name *
                <input
                  value={form.fullName}
                  onChange={(event) =>
                    updateForm("fullName", event.target.value)
                  }
                  required
                />
              </label>

              <label>
                Email address *
                <input
                  type="email"
                  value={form.email}
                  onChange={(event) =>
                    updateForm("email", event.target.value)
                  }
                  required
                />
              </label>

              <label>
                Phone number
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(event) =>
                    updateForm("phone", event.target.value)
                  }
                />
              </label>

              <label>
                Cover letter / Introduction
                <textarea
                  rows={5}
                  value={form.coverLetter}
                  onChange={(event) =>
                    updateForm("coverLetter", event.target.value)
                  }
                  placeholder="Briefly introduce yourself and explain your interest in this role."
                />
              </label>

              <label className={styles.applyConsent}>
                <input
                  type="checkbox"
                  checked={form.consent}
                  onChange={(event) =>
                    updateForm("consent", event.target.checked)
                  }
                />
                <span>
                  I understand this is a demo application. My information
                  will be saved locally and will not be sent to an employer.
                </span>
              </label>

              {message && (
                <p className={styles.applicationMessage} role="alert">
                  {message}
                </p>
              )}

              <button
                type="submit"
                className={styles.primaryButton}
                disabled={submitting}
              >
                <Send size={17} />
                {submitting ? "Saving..." : "Save Demo Application"}
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
