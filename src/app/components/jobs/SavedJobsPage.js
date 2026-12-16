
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
import { getManagedJobById } from "@/services/jobService";
import { cacheJobForSession, sanitizeJobRecord } from "@/lib/sanitizeText";

import styles from "./JobFinder.module.css";

export default function SavedJobsPage() {
  const [jobs, setJobs] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    function syncSaved() {
      const raw = getSavedJobs();
      const hydrated = raw.map((item) => sanitizeJobRecord(getManagedJobById(item.id) || item)).filter(Boolean);
      setJobs(hydrated);
      setLoaded(true);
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

  function handleRemove(id) {
    setJobs(removeSavedJob(id));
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
                      <FileText size={14} /> Make CV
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

        <p className={styles.disclaimer}>
          Saved jobs are stored in this browser for your member
          session. They are not synced to a server yet.
        </p>
      </div>
    </div>
  );
}
