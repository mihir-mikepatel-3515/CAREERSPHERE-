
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
  Send,
  Clock3,
  FileText,
  AlertTriangle,
} from "lucide-react";

import {
  getSavedJobs,
  isJobSaved,
  toggleSavedJob,
} from "@/lib/storage";

import { getCurrentMember } from "@/lib/memberAuth";
import { migrateLegacyCandidateData } from "@/lib/jobs/migrateLegacyCandidateData";
import { createJobPostingJsonLd, serializeJsonLd } from "@/lib/jobs/seo.mjs";
import { getSafeHttpUrl } from "@/lib/jobs/external-links.mjs";
import JobTailoringPanel from "./JobTailoringPanel";
import {
  cacheJobForSession,
  readCachedJobFromSession,
  sanitizeJobRecord,
} from "@/lib/sanitizeText";

import styles from "./JobFinder.module.css";


export default function JobDetails({ job: initialJob, jobId, basePath = "/candidate/jobs", similarJobs = [], applying = false }) {
  const router = useRouter();

  const [job, setJob] = useState(() => (initialJob ? sanitizeJobRecord(initialJob) : null));
  const [resolved, setResolved] = useState(Boolean(initialJob));
  const [detailError, setDetailError] = useState("");
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    function hydrateResolvedJob(rawJob) {
      if (cancelled || !rawJob) return;
      const cleanJob = sanitizeJobRecord(rawJob);
      setJob(cleanJob);
      setResolved(true);
      cacheJobForSession(cleanJob);

      setSaved(isJobSaved(cleanJob.id));
      const member = getCurrentMember();
      if (member?.id) {
        migrateLegacyCandidateData(member.id).catch(() => {}).then(() =>
          fetch("/api/jobs/activity", {cache:"no-store"})
        ).then(response => response.ok ? response.json() : null).then(activity => {
          if (!activity || cancelled) return;
          if (Array.isArray(activity?.jobs)) setSaved(activity.jobs.some((item) => String(item.id) === String(cleanJob.id)));
        }).catch(() => {});
      }
    }

    queueMicrotask(() => {
      if (cancelled) return;

      const cachedLive = jobId ? readCachedJobFromSession(jobId) : null;
      const savedMatch = jobId
        ? getSavedJobs().find((item) => String(item.id) === String(jobId))
        : null;
      const currentJob =
        initialJob ||
        cachedLive ||
        savedMatch;

      if (!currentJob && String(jobId || "").startsWith("LIVE-")) {
        fetch(`/api/jobs/${encodeURIComponent(jobId)}`, { cache: "no-store" })
          .then(async (response) => {
            const payload = await response.json();
            if (!response.ok) throw new Error(payload.error || "Unable to load this live job.");
            hydrateResolvedJob(payload.job || null);
          })
          .catch((error) => {
            if (!cancelled) {
              setDetailError(error.message || "Unable to load this live job.");
              setResolved(true);
            }
          });
        return;
      }

      if (!currentJob) {
        setJob(null);
        setResolved(true);
        return;
      }

      hydrateResolvedJob(currentJob);
    });

    return () => {
      cancelled = true;
    };
  }, [initialJob, jobId, basePath, router]);

  useEffect(() => {
    if (basePath === "/candidate/jobs" && job?.title) {
      document.title = job.title + " | CareerSphere";
    }
  }, [basePath, job?.title]);

  if (!resolved) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>Loading job details...</div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          <div className={styles.emptyState}>
            <h3>Job listing not found</h3>
            <p>{detailError || "This listing may have expired or been removed from its source."}</p>
            <Link href={basePath} className={styles.primaryButton}>
              Back to job search
            </Link>
          </div>
        </div>
      </div>
    );
  }

  async function handleSave() {
    const member = getCurrentMember();
    if (!member) {
      router.push(`/signin?next=${encodeURIComponent(`${basePath}/${job.id}`)}`);
      return;
    }
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(job.id || ""));
    if (!isUuid) {
      const result = toggleSavedJob(job);
      setSaved(result.saved);
      setMessage(result.saved ? "Job saved to your list." : "Job removed from your saved list.");
      return;
    }
    try {
      const response = await fetch(saved ? `/api/jobs/saved?jobId=${encodeURIComponent(job.id)}` : "/api/jobs/saved", {
        method: saved ? "DELETE" : "POST",
        headers: saved ? undefined : { "content-type": "application/json" },
        body: saved ? undefined : JSON.stringify({ jobId: job.id }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Unable to update saved jobs.");
      setSaved(!saved);
      setMessage(saved ? "Job removed from your saved list." : "Job saved to your list.");
    } catch (error) {
      setMessage(error.message || "Unable to update saved jobs.");
    }
  }

  async function handleReportJob() {
    if (!getCurrentMember()) {
      router.push(`/signin?next=${encodeURIComponent(`${basePath}/${job.id}`)}`);
      return;
    }
    const reason = window.prompt("Briefly tell us what is wrong with this job listing:");
    if (!reason?.trim()) return;
    try {
      const response = await fetch(`/api/jobs/${encodeURIComponent(job.id)}/report`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Unable to submit report.");
      setMessage("Thanks. Your report has been sent to CareerSphere admins.");
    } catch (error) {
      setMessage(error.message || "Unable to submit report.");
    }
  }



  return (
    <div className={styles.page}>
      {job && !["himalayas", "jobicy", "remotive"].includes(job.source) && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(createJobPostingJsonLd(job, process.env.NEXT_PUBLIC_APP_URL || "https://careersphere.example")) }} />}
      <div className={styles.container}>
        <Link href={basePath} className={styles.backLink}>
          <ArrowLeft size={17} />
          Back to job search
        </Link>

        <article className={styles.detailsCard}>
          <span className={styles.demoBadge}>{job.isLive ? `Listed by ${job.sourceName || job.source || "Job provider"}` : "DEMO LISTING"}</span>

          <div className={styles.detailsCompanyLogo}>
            {job.company?.charAt(0)?.toUpperCase() || "C"}
          </div>

          <h1 className={styles.detailsTitle}>{job.title}</h1>
          {getSafeHttpUrl(job.sourceUrl) && (
            <a href={getSafeHttpUrl(job.sourceUrl)} target="_blank" rel="noopener noreferrer">
              Original listing · {job.sourceName || job.source || job.company}
            </a>
          )}
          <h2 className={styles.detailsCompany}>{basePath==="/candidate/jobs" && job.id ?
            <Link href={`/candidate/jobs/employers/${job.id}?job=${encodeURIComponent(job.id)}`}>{job.company}</Link> : job.company}</h2>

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

            {!applying && <Link href={`/candidate/jobs/${encodeURIComponent(job.id)}/apply`} className={styles.primaryButton}
              onClick={() => cacheJobForSession(job)}>
              <Send size={17}/> Apply for This Job
            </Link>}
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

            {/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(job.id || "")) && (
              <button type="button" className={styles.secondaryButton} onClick={handleReportJob}>
                <AlertTriangle size={17} /> Report this job
              </button>
            )}

            <Link
              href={`/candidate/resume?jobId=${encodeURIComponent(job.id)}&apply=1`}
              className={styles.secondaryButton}
              onClick={() => cacheJobForSession(job)}
            >
              <FileText size={17} />
              Tailor a resume

            </Link>
            <Link className={styles.secondaryButton} href="/candidate/dashboard#my-documents">My Documents</Link>
          </div>

          {applying && <JobTailoringPanel job={job} />}

          {message && (
            <p className={styles.applicationMessage} role="status">
              {message}
            </p>
          )}

          <div className={styles.detailsSection}>
            <h3>About this role</h3>
            <p style={{ whiteSpace: "pre-line" }}>{job.description}</p>
          </div>

          <div className={styles.detailsSection}>
            <h3>Responsibilities</h3>
            {(job.responsibilities || []).length > 0 ? (
              <ul>
                {job.responsibilities.map((item, index) => (
                  <li key={`${item}-${index}`}>{item}</li>
                ))}
              </ul>
            ) : (
              <p>Review the role overview above for core responsibilities and day-to-day expectations.</p>
            )}
          </div>

          <div className={styles.detailsSection}>
            <h3>Requirements</h3>
            {(job.requirements || []).length > 0 ? (
              <ul>
                {job.requirements.map((item, index) => (
                  <li key={`${item}-${index}`}>{item}</li>
                ))}
              </ul>
            ) : (
              <p>See the original listing for full requirements.</p>
            )}
          </div>

          {Array.isArray(similarJobs) && similarJobs.length > 0 && (
            <section className={styles.similarJobsSection} aria-label="Similar jobs">
              <div className={styles.sectionHeader}>
                <h3>Similar Roles</h3>
                <Link href={basePath} className={styles.secondaryButton}>
                  View all jobs
                </Link>
              </div>
              <div className={styles.similarJobsGrid}>
                {similarJobs.map((item) => {
                  const targetId = item._id || item.id;
                  return (
                    <article key={String(targetId)} className={styles.similarJobCard}>
                      <div>
                        <h4>{item.title}</h4>
                        <p className={styles.similarJobMeta}>
                          {item.company} · {item.location}
                        </p>
                        {(item.sourceName || item.source) && (
                          <span className={styles.tag}>via {item.sourceName || item.source}</span>
                        )}
                      </div>
                      <Link
                        href={`${basePath}/${encodeURIComponent(String(targetId))}`}
                        className={styles.secondaryButton}
                      >
                        View Details
                      </Link>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </article>
      </div>

    </div>
  );
}
