"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { computeJobMatchScore } from "@/lib/jobs/match-score.mjs";
import { cacheJobForSession } from "@/lib/sanitizeText";
import s from "./Focus.module.css";

export default function DocumentJobs({ snapshot }) {
  const [jobs, setJobs] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const role = snapshot.professionalHeadline || snapshot.workExperience?.[0]?.jobTitle;
      const skill = snapshot.technicalSkills?.[0]?.skillName;
      const terms = [...new Set([role, skill].filter(Boolean))];
      const matches = new Map();
      for (const term of terms.length ? terms : [""]) {
        try {
          const response = await fetch("/api/job-board?q=" + encodeURIComponent(term.slice(0, 100)), { signal: controller.signal });
          if (!response.ok) continue;
          const data = await response.json();
          for (const job of data.jobs || []) {
            if (!job.isLive || !job.sourceUrl) continue;
            const score = computeJobMatchScore(job, snapshot);
            if (score > 0) matches.set(job.sourceUrl, { ...job, score });
          }
        } catch {
          if (controller.signal.aborted) return;
        }
      }
      if (!controller.signal.aborted) setJobs([...matches.values()].sort((a,b) => b.score - a.score).slice(0, 3));
    }, 650);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [snapshot]);
  return <section className={s.box} aria-label="Recommended jobs">
    <div className={s.row}><strong>Recommended jobs</strong><Link href="/candidate/jobs">Find Other Jobs</Link></div>
    {!jobs ? <small>Checking for matches…</small> : jobs.length === 0 ?
      <small>No matching listings available right now.</small> :
      jobs.map(job => <Link className={s.line} key={job.id} href={`/candidate/jobs/${encodeURIComponent(job.id)}/apply`}
        onClick={() => cacheJobForSession(job)}>
        <strong>{job.title}</strong><span>{job.company} · {job.location} · {job.sourceName}</span>
      </Link>)}
  </section>;
}
