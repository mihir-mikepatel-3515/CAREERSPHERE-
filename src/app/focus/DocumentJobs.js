"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { computeJobMatchScore, RECOMMENDED_THRESHOLD } from "@/lib/jobs/match-score.mjs";
import { cacheJobForSession } from "@/lib/sanitizeText";
import s from "./Focus.module.css";

export default function DocumentJobs({ snapshot }) {
  const [listings, setListings] = useState(null);
  const role=snapshot.professionalHeadline || snapshot.workExperience?.[0]?.jobTitle;
  const skill=snapshot.technicalSkills?.[0]?.skillName;
  const jobs=listings?.map(job=>({...job,score:computeJobMatchScore(job,snapshot)}))
    .filter(job=>job.score>=RECOMMENDED_THRESHOLD)
    .sort((a,b)=>b.score-a.score||Date.parse(b.postedAt)-Date.parse(a.postedAt)).slice(0,3);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {

      const terms = [...new Set([role, skill].filter(Boolean))];
      const matches = new Map();
      for (const term of terms) {
        try {
          const response = await fetch("/api/job-board", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({q:term.slice(0,100),sort:"newest",region:"gujarat"}),signal:controller.signal});
          if (!response.ok) continue;
          const data = await response.json();
          for (const job of data.jobs || []) {
            if (!job.isLive || !job.sourceUrl) continue;
            matches.set(job.sourceUrl,job);
          }
        } catch {
          if (controller.signal.aborted) return;
        }
      }
      if (!controller.signal.aborted) setListings([...matches.values()]);
    }, 650);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [role,skill]);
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
