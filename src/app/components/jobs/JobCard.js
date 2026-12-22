"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bookmark,
  MapPin,
  BriefcaseBusiness,
  Clock3,
  Wallet,
  ArrowUpRight,
  FileText,
  Send,
} from "lucide-react";
import { getCurrentMember } from "@/lib/memberAuth";
import { isJobSaved, toggleSavedJob } from "@/lib/storage";
import { cacheJobForSession, sanitizeJobRecord } from "@/lib/sanitizeText";
import { getProfileData } from "@/lib/profileManager";
import { computeJobMatchScore } from "@/lib/jobs/match-score.mjs";
import styles from "./JobFinder.module.css";

export default function JobCard({ job: rawJob, basePath = "/candidate/jobs" }) {
  const job = sanitizeJobRecord(rawJob) || rawJob;
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const [matchScore, setMatchScore] = useState(null);

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (!cancelled) {
        setSaved(isJobSaved(job.id));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [job.id]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const profile = getCurrentMember() ? getProfileData() : null;
      setMatchScore(profile ? computeJobMatchScore(job, profile) : null);
    });
    return () => { cancelled = true; };
  }, [job]);

  function handleSave() {
    if (!getCurrentMember()) {
      router.push(`/signin?next=${encodeURIComponent(`${basePath}/${job.id}`)}`);
      return;
    }

    const result = toggleSavedJob(job);
    setSaved(result.saved);
  }

  return (
    <article className={styles.jobCard}>
      <div className={styles.jobCardTop}>
        <div className={styles.companyLogo}>
          {job.company?.charAt(0)?.toUpperCase() || "C"}
        </div>

        <button
          type="button"
          className={`${styles.saveButton} ${saved ? styles.saved : ""}`}
          onClick={handleSave}
          aria-label={saved ? "Remove saved job" : "Save job"}
          title={saved ? "Remove saved job" : "Save job"}
        >
          <Bookmark size={19} fill={saved ? "currentColor" : "none"} />
        </button>
      </div>

      <div className={styles.jobTitleRow}>
        <div>
          <h3>{job.title}</h3>
          <p className={styles.companyName}>{job.company}</p>
        </div>
        <span className={styles.demoBadge}>{job.isLive ? "LIVE" : "DEMO"}</span>
        {matchScore !== null && <span className={styles.matchBadge}>{matchScore}% match</span>}
      </div>

      <div className={styles.jobMeta}>
        <span><MapPin size={15} />{job.location}</span>
        <span><BriefcaseBusiness size={15} />{job.experience}</span>
        <span><Clock3 size={15} />{job.employmentType}</span>
        <span><Wallet size={15} />{job.salary}</span>
      </div>

      <div className={styles.tagRow}>
        <span className={styles.tag}>{job.workMode}</span>
        <span className={styles.tag}>{job.category}</span>
        {(job.skills || []).slice(0, 3).map((skill) => (
          <span className={styles.skillTag} key={skill}>{skill}</span>
        ))}
      </div>

      <p className={styles.jobDescription}>{job.description}</p>

      <div className={styles.jobCardFooter}>
        <span className={styles.postedText}>{job.posted}</span>
        <div className={styles.jobCardLinks}>
          <Link
            href={`/candidate/resume?jobId=${encodeURIComponent(job.id)}&apply=1`}
            className={styles.tailorLink}
            onClick={() => cacheJobForSession(job)}
          >
            <FileText size={14} /> Make CV as per this job
          </Link>
          <Link
            href={`/candidate/jobs/${encodeURIComponent(job.id)}/apply`}
            className={styles.tailorLink}
            onClick={() => cacheJobForSession(job)}
          >
            <Send size={14} /> Apply
          </Link>
          <Link
            href={`${basePath}/${job.id}`}
            className={styles.detailsLink}
            onClick={() => cacheJobForSession(job)}
          >
            Details <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>
    </article>
  );
}
