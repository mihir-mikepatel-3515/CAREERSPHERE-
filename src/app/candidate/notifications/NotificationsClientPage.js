"use client";

import { useAuth } from "@/context/AuthContext";
import Link from "next/link";
import {
  Bell,
  CalendarClock,
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  Sparkles,
} from "lucide-react";

import { useWorkspaceNotifications } from "@/app/components/dashboard/useWorkspaceNotifications";

export default function NotificationsPage() {
  const { currentUser } = useAuth();
  const { items, readIds, loaded, unreadCount, markAllRead, markOneRead } = useWorkspaceNotifications("/candidate/notifications", currentUser?.id);

  if (!loaded) {
    return <div className="cs-page">Loading notifications...</div>;
  }

  return (
    <div className="cs-page">
      <div className="cs-page-heading">
        <div>
          <p className="cs-eyebrow">WORKSPACE ALERTS</p>
          <h1>Notifications ({items.length}) <span className="cs-unread" aria-live="polite">{unreadCount} unread</span></h1>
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
              style={{ flexWrap: "wrap", overflowWrap: "anywhere" }}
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

              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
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
