
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import {
  Bookmark,
  Trash2,
  MapPin,
  BriefcaseBusiness,
  ArrowRight,
  Wallet,
  FileText,
  Send,
} from "lucide-react";

import {
  getSavedJobs,
  removeSavedJob,
} from "@/lib/storage";
import { getCurrentMember } from "@/lib/memberAuth";
import { migrateLegacyCandidateData } from "@/lib/jobs/migrateLegacyCandidateData";
import { cacheJobForSession, sanitizeJobRecord } from "@/lib/sanitizeText";

import styles from "./JobFinder.module.css";

export default function SavedJobsPage() {
  const [jobs, setJobs] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    function syncSaved() {
      const raw = getSavedJobs();
      const hydrated = raw.map((item) => sanitizeJobRecord(item)).filter(Boolean);
      setJobs(hydrated);
      setLoaded(true);
      const member = getCurrentMember();
      if (member?.id) {
        migrateLegacyCandidateData(member.id).finally(() => fetch("/api/jobs/saved", { cache: "no-store" })
          .then((response) => response.ok ? response.json() : null)
          .then((payload) => {
            if (cancelled || !Array.isArray(payload?.jobs)) return;
            const remote = payload.jobs.map((item) => sanitizeJobRecord(item)).filter(Boolean);
            const remoteIds = new Set(remote.map((item) => String(item.id)));
            setJobs([...remote, ...hydrated.filter((item) => !remoteIds.has(String(item.id)))]);
          })
          .catch(() => {}));
      }
    }

    queueMicrotask(() => {
      if (!cancelled) syncSaved();
    });

    window.addEventListener("storage", syncSaved);
    window.addEventListener("focus", syncSaved);

    return () => {
      cancelled = true;
      window.removeEventListener("storage", syncSaved);
      window.removeEventListener("focus", syncSaved);
    };
  }, []);

  async function handleRemove(id) {
    const member = getCurrentMember();
    if (member && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(id))) {
      try {
        const response = await fetch(`/api/jobs/saved?jobId=${encodeURIComponent(id)}`, { method: "DELETE" });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message || "Unable to remove saved job.");
      } catch (removeError) {
        setError(removeError.message || "Unable to remove saved job.");
        return;
      }
    }
    removeSavedJob(id);
    setJobs((current) => current.filter((job) => String(job.id) !== String(id)));
  }

  if (!loaded) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          <p>Loading saved jobs...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <div className={styles.resultsHeader}>
          <div>
            <h2>My Saved Jobs</h2>
            <p>
              {jobs.length} {jobs.length === 1 ? "job" : "jobs"} saved for later
            </p>
          </div>

          <Link
            href="/candidate/jobs"
            className={styles.detailsLink}
          >
            Find more jobs <ArrowRight size={16} />
          </Link>
        </div>

        {error && <p role="alert" className={styles.applicationMessage}>{error}</p>}

        {jobs.length === 0 ? (
          <div className={styles.emptyState}>
            <div>
              <Bookmark size={28} />
            </div>

            <h3>No saved jobs yet</h3>

            <p>
              Save interesting opportunities from Job Finder
              and find them here later.
            </p>

            <Link
              href="/candidate/jobs"
              className={styles.primaryButton}
            >
              Explore jobs
            </Link>
          </div>
        ) : (
          <div className={styles.jobGrid}>
            {jobs.map((job) => (
              <article className={styles.jobCard} key={job.id}>
                <div className={styles.jobCardTop}>
                  <div className={styles.companyLogo}>
                    {job.company?.charAt(0)?.toUpperCase() || "C"}
                  </div>

                  <button
                    type="button"
                    className={styles.removeSavedButton}
                    onClick={() => handleRemove(job.id)}
                    aria-label={`Remove ${job.title} from saved jobs`}
                  >
                    <Trash2 size={17} />
                    Remove
                  </button>
                </div>

                <h3 className={styles.savedJobTitle}>
                  {job.title}
                </h3>

                <p className={styles.companyName}>
                  {job.company}
                </p>

                <div className={styles.jobMeta}>
                  <span>
                    <MapPin size={15} />
                    {job.location}
                  </span>

                  <span>
                    <BriefcaseBusiness size={15} />
                    {job.employmentType}
                  </span>

                  <span>
                    <Wallet size={15} />
                    {job.salary || "Not specified"}
                  </span>
                </div>

                <div className={styles.tagRow}>
                  {job.workMode && (
                    <span className={styles.tag}>
                      {job.workMode}
                    </span>
                  )}

                  {job.category && (
                    <span className={styles.tag}>
                      {job.category}
                    </span>
                  )}
                </div>

                <div className={styles.jobCardFooter}>
                  <span className={styles.demoBadge}>
                    {job.isDemo ? "DEMO" : "SAVED"}
                  </span>

                  <div className={styles.jobCardLinks}>
                    <Link
                      href={`/candidate/resume?jobId=${encodeURIComponent(job.id)}&apply=1`}
                      className={styles.tailorLink}
                      onClick={() => cacheJobForSession(job)}
                    >
                      <FileText size={14} /> Tailor resume
                    </Link>

                    <Link
                      href={`/candidate/jobs/${job.id}?apply=1`}
                      className={styles.tailorLink}
                      onClick={() => cacheJobForSession(job)}
                    >
                      <Send size={14} /> Apply
                    </Link>

                    <Link
                      href={`/candidate/jobs/${job.id}`}
                      className={styles.detailsLink}
                      onClick={() => cacheJobForSession(job)}
                    >
                      Details <ArrowRight size={16} />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        <p className={styles.disclaimer}>Saved jobs are synchronized through your CareerSphere account. Previously saved browser records remain available while they are transferred.</p>
      </div>
    </div>
  );
}
