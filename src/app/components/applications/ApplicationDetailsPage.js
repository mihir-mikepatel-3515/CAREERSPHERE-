
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import {
  ArrowLeft,
  CalendarDays,
  MapPin,
  BriefcaseBusiness,
  ClipboardList,
  UserRound,
  Mail,
  Phone,
  Building2,
  FileText,
} from "lucide-react";

import { getApplicationById } from "@/lib/storage";
import styles from "../jobs/JobFinder.module.css";

function formatDate(value) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ApplicationDetailsPage({
  applicationId,
}) {
  const [application, setApplication] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) return;
      setApplication(getApplicationById(applicationId));
      setLoaded(true);
    });

    return () => {
      cancelled = true;
    };
  }, [applicationId]);

  if (!loaded) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          Loading application...
        </div>
      </div>
    );
  }

  if (!application) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          <div className={styles.emptyState}>
            <div>
              <ClipboardList size={28} />
            </div>

            <h3>Application not found</h3>

            <p>
              This record may not exist in this browser or
              may belong to another member session.
            </p>

            <Link
              href="/candidate/applications"
              className={styles.primaryButton}
            >
              Back to applications
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const applicant = application.applicant || {};

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <Link
          href="/candidate/applications"
          className={styles.backLink}
        >
          <ArrowLeft size={17} />
          Back to applications
        </Link>

        <article className={styles.detailsCard}>
          <span className={styles.demoBadge}>
            LOCAL DEMO RECORD
          </span>

          <h1 className={styles.detailsTitle}>
            {application.jobTitle}
          </h1>

          <h2 className={styles.detailsCompany}>
            {application.company}
          </h2>

          <div className={styles.detailsMeta}>
            <span>
              <MapPin size={16} />
              {application.location}
            </span>

            <span>
              <CalendarDays size={16} />
              {formatDate(application.appliedAt)}
            </span>

            <span>
              <BriefcaseBusiness size={16} />
              {application.employmentType || "Not specified"}
            </span>
          </div>

          <div className={styles.applicationDetailStatus}>
            <span>Current tracking status</span>
            <strong>{application.status}</strong>
          </div>

          <div className={styles.detailsSection}>
            <h3>
              <ClipboardList size={18} />
              Application reference
            </h3>

            <p>{application.id}</p>
          </div>

          <div className={styles.detailsSection}>
            <h3>
              <UserRound size={18} />
              Applicant information
            </h3>

            <div className={styles.applicantDetails}>
              <p>
                <strong>Name:</strong>{" "}
                {applicant.fullName || "Not recorded"}
              </p>

              <p>
                <Mail size={15} />
                {applicant.email || "Not recorded"}
              </p>

              <p>
                <Phone size={15} />
                {applicant.phone || "Not recorded"}
              </p>
            </div>
          </div>

          {application.coverLetter && (
            <div className={styles.detailsSection}>
              <h3>
                <FileText size={18} />
                Cover letter / Introduction
              </h3>

              <p className={styles.applicationCoverLetter}>
                {application.coverLetter}
              </p>
            </div>
          )}

          <div className={styles.detailsSection}>
            <h3>Application timeline</h3>

            <div className={styles.applicationTimeline}>
              {(application.timeline || []).map((item, index) => (
                <div
                  className={styles.timelineItem}
                  key={`${item.status}-${index}`}
                >
                  <span className={styles.timelineDot} />

                  <div>
                    <strong>{item.status}</strong>
                    <p>{item.note}</p>
                    <small>{formatDate(item.date)}</small>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.demoWarning}>
            This record is stored locally in your browser. It is not
            proof that the employer received your application.
            Employer submission, interview updates and status
            synchronization require a backend and employer integration.
          </div>
        </article>
      </div>
    </div>
  );
}
