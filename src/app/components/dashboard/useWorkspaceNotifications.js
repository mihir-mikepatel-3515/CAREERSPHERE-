import { createContext, useEffect, useState } from "react";
import {
  getPendingProposals,
  getProfileCompletionDetails,
  getProfileData,
} from "@/lib/profileManager";
import { getApplications, getSavedJobs } from "@/lib/storage";
import { getCurrentMember } from "@/lib/memberAuth";

export const NotificationsContext = createContext(null);

export function useWorkspaceNotifications(pathname, memberId) {
  const [items, setItems] = useState([]);
  const [readIds, setReadIds] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let updates = [];
    function refresh() {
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

      const generated = [...updates];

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
    }

    const events = ["storage", "focus", "careersphere-profile-updated", "careersphere-jobs-updated"];
    queueMicrotask(refresh);
    const controller = new AbortController();
    if (memberId) {
      fetch("/api/updates",{signal:controller.signal,cache:"no-store"})
        .then(response => response.ok ? response.json() : [])
        .then(rows => {
          updates = rows.map(row => ({ id: "news-" + row.id, title: row.title, detail: row.body,
            href: "/candidate/dashboard", cta: "Dashboard", type: "announcement" }));
          refresh();
        }).catch(() => { /* Keep locally generated alerts available when offline. */ });
    }
    events.forEach(event => window.addEventListener(event, refresh));
    return () => {
      cancelled = true;
      controller.abort();
      events.forEach(event => window.removeEventListener(event, refresh));
    };
  }, [pathname, memberId]);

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

  const unreadCount = items.filter(item => !readIds.includes(item.id)).length;
  return { items, readIds, loaded, unreadCount, markAllRead, markOneRead };
}
