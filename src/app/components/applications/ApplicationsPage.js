
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

import {
  ClipboardList,
  MapPin,
  CalendarDays,
  ArrowRight,
  BriefcaseBusiness,
  Building2,
} from "lucide-react";

import { getApplications } from "@/lib/storage";
import styles from "../jobs/JobFinder.module.css";

const STATUSES = [
  "All",
  "Submitted",
  "Under Review",
  "Interview",
  "Rejected",
  "Accepted",
];

function formatDate(value) {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function ApplicationsPage() {
  const [applications, setApplications] = useState([]);
  const [filter, setFilter] = useState("All");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) return;
      setApplications(getApplications());
      setLoaded(true);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    if (filter === "All") return applications;

    return applications.filter(
      (item) => item.status === filter
    );
  }, [applications, filter]);

  const counts = useMemo(() => ({
    total: applications.length,
    submitted: applications.filter(
      (item) => item.status === "Submitted"
    ).length,
    interview: applications.filter(
      (item) => item.status === "Interview"
    ).length,
    accepted: applications.filter(
      (item) => item.status === "Accepted"
    ).length,
  }), [applications]);

  if (!loaded) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          <p>Loading your applications...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <div className={styles.resultsHeader}>
          <div>
            <span className={styles.eyebrow}>
              CANDIDATE WORKSPACE
            </span>

            <h2>My Applications</h2>

            <p>
              Keep your application records organized in one place.
            </p>
          </div>

          <span className={styles.demoNotice}>
            Local demo tracking
          </span>
        </div>

        <div className={styles.applicationStats}>
          <div>
            <strong>{counts.total}</strong>
            <span>Total applications</span>
          </div>

          <div>
            <strong>{counts.submitted}</strong>
            <span>Submitted</span>
          </div>

          <div>
            <strong>{counts.interview}</strong>
            <span>Interviews</span>
          </div>

          <div>
            <strong>{counts.accepted}</strong>
            <span>Accepted</span>
          </div>
        </div>

        <div className={styles.applicationFilters}>
          {STATUSES.map((status) => (
            <button
              type="button"
              key={status}
              onClick={() => setFilter(status)}
              className={
                filter === status
                  ? styles.applicationFilterActive
                  : ""
              }
            >
              {status}
              {status === "All" && (
                <span> ({counts.total})</span>
              )}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className={styles.emptyState}>
            <div>
              <ClipboardList size={28} />
            </div>

            <h3>
              {applications.length
                ? "No applications in this category"
                : "No applications yet"}
            </h3>

            <p>
              {applications.length
                ? "Try selecting another application status."
                : "Explore demo job listings and create an application tracking record."}
            </p>

            <Link
              href="/candidate/jobs"
              className={styles.primaryButton}
            >
              Browse jobs
            </Link>
          </div>
        ) : (
          <div className={styles.applicationList}>
            {filtered.map((application) => (
              <article
                className={styles.applicationCard}
                key={application.id}
              >
                <div className={styles.companyLogo}>
                  {application.company?.charAt(0)?.toUpperCase() || "C"}
                </div>

                <div className={styles.applicationInfo}>
                  <h3>{application.jobTitle}</h3>

                  <p>{application.company}</p>

                  <div className={styles.applicationMeta}>
                    <span>
                      <MapPin size={14} />
                      {application.location}
                    </span>

                    <span>
                      <CalendarDays size={14} />
                      Applied {formatDate(application.appliedAt)}
                    </span>

                    <span>
                      <BriefcaseBusiness size={14} />
                      {application.employmentType || "Not specified"}
                    </span>
                  </div>
                </div>

                <div className={styles.applicationActions}>
                  <span className={styles.statusPill}>
                    {application.status}
                  </span>

                  <Link
                    href={`/candidate/applications/${application.id}`}
                    className={styles.detailsLink}
                  >
                    Details <ArrowRight size={15} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}

        <p className={styles.disclaimer}>
          These are local tracking records only. No application
          has been sent to an employer. Employer status updates
          are not connected yet.
        </p>
      </div>
    </div>
  );
}
