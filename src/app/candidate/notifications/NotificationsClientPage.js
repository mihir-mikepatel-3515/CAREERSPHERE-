"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  CalendarClock,
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  Sparkles,
} from "lucide-react";

import {
  getPendingProposals,
  getProfileCompletionDetails,
  getProfileData,
} from "@/lib/profileManager";
import { getApplications, getSavedJobs } from "@/lib/storage";
import { getCurrentMember } from "@/lib/memberAuth";

export default function NotificationsPage() {
  const [items, setItems] = useState([]);
  const [readIds, setReadIds] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const member = getCurrentMember();
      const readKey = member?.id ? `careersphere-notifications-read-${member.id}` : null;
      let storedRead = [];
      if (readKey) {
        try {
          storedRead = JSON.parse(localStorage.getItem(readKey) || "[]");
        } catch {
          storedRead = [];
        }
      }
      setReadIds(Array.isArray(storedRead) ? storedRead : []);

      const profile = getProfileData();
      const details = getProfileCompletionDetails(profile);
      const pending = getPendingProposals().filter((p) => p.action !== "UNCHANGED");
      const apps = getApplications();
      const saved = getSavedJobs();

      const generated = [];

      if (pending.length > 0) {
        generated.push({
          id: "notif-pending-proposals",
          title: `${pending.length} AI/document suggestion${pending.length > 1 ? "s" : ""} waiting for review`,
          detail: "Approve or clarify extracted profile suggestions in Master Profile before using them in resumes.",
          href: "/candidate/profile",
          cta: "Review Suggestions",
          type: "profile",
        });
      }

      if (details.resumeUnlocked) {
        generated.push({
          id: "notif-resume-unlocked",
          title: "Resume Studio is unlocked",
          detail: `Your Master Profile reached ${details.percentage}% completion. You can build and export ATS-aware CVs.`,
          href: "/candidate/resume",
          cta: "Open Resume Studio",
          type: "milestone",
        });
      }

      if (details.portfolioUnlocked) {
        generated.push({
          id: "notif-portfolio-unlocked",
          title: "Portfolio Studio is unlocked",
          detail: "You can design and publish live online portfolio website links.",
          href: "/candidate/portfolio",
          cta: "Open Portfolio Studio",
          type: "milestone",
        });
      }

      apps
        .filter((a) => a.interviewDate)
        .forEach((a) => {
          generated.push({
            id: `notif-interview-${a.id}`,
            title: `Upcoming interview: ${a.jobTitle} at ${a.company}`,
            detail: `Scheduled for ${a.interviewDate}. Practice with Interview Studio before your session.`,
            href: "/candidate/interview",
            cta: "Practice Interview",
            type: "interview",
          });
        });

      if (saved.length > 0) {
        generated.push({
          id: "notif-saved-jobs",
          title: `You have ${saved.length} saved job${saved.length > 1 ? "s" : ""}`,
          detail: "Review compatibility scores and tailor resumes before submitting applications.",
          href: "/candidate/saved-jobs",
          cta: "View Saved Jobs",
          type: "jobs",
        });
      }

      if (generated.length === 0) {
        generated.push({
          id: "notif-welcome",
          title: "Complete your Master Profile to unlock career tools",
          detail: "Add your background manually, upload a PDF/DOCX CV, or paste career notes.",
          href: "/candidate/profile",
          cta: "Go to Master Profile",
          type: "profile",
        });
      }

      setItems(generated);
      setLoaded(true);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  function markAllRead() {
    const member = getCurrentMember();
    const next = items.map((i) => i.id);
    setReadIds(next);
    if (member?.id) {
      localStorage.setItem(
        `careersphere-notifications-read-${member.id}`,
        JSON.stringify(next)
      );
    }
  }

  function markOneRead(id) {
    if (readIds.includes(id)) return;
    const next = [...readIds, id];
    setReadIds(next);
    const member = getCurrentMember();
    if (member?.id) {
      localStorage.setItem(
        `careersphere-notifications-read-${member.id}`,
        JSON.stringify(next)
      );
    }
  }

  if (!loaded) {
    return <div className="cs-page">Loading notifications...</div>;
  }

  const unreadCount = items.filter((i) => !readIds.includes(i.id)).length;

  return (
    <div className="cs-page">
      <div className="cs-page-heading">
        <div>
          <p className="cs-eyebrow">WORKSPACE ALERTS</p>
          <h1>Notifications ({unreadCount} unread)</h1>
          <p>Stay on top of Master Profile reviews, interview schedules, and unlocked career tools.</p>
        </div>

        <button type="button" className="cs-secondary-button" onClick={markAllRead}>
          <CheckCheck size={16} /> Mark All Read
        </button>
      </div>

      <section className="cs-panel" style={{ display: "grid", gap: 12 }}>
        {items.map((item) => {
          const isRead = readIds.includes(item.id);
          return (
            <article
              key={item.id}
              className={`cs-notif-item ${isRead ? "is-read" : "is-unread"}`}
            >
              <div className="cs-notif-icon">
                {item.type === "interview" ? (
                  <CalendarClock size={18} />
                ) : item.type === "milestone" ? (
                  <CheckCircle2 size={18} />
                ) : item.type === "jobs" ? (
                  <ClipboardList size={18} />
                ) : (
                  <Sparkles size={18} />
                )}
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <strong>{item.title}</strong>
                <p>{item.detail}</p>
              </div>

              <div style={{ display: "flex", gap: 8, alignItems: "center", flexShrink: 0 }}>
                {!isRead && (
                  <button
                    type="button"
                    className="cs-notif-read-btn"
                    onClick={() => markOneRead(item.id)}
                  >
                    <Bell size={13} /> Mark read
                  </button>
                )}
                <Link href={item.href} className="cs-primary-button" onClick={() => markOneRead(item.id)}>
                  {item.cta}
                </Link>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
