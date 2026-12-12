
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import {
  UserRound,
  Mail,
  Phone,
  ShieldCheck,
  Bell,
  BriefcaseBusiness,
  FileText,
  Sparkles,
  LogOut,
  Save,
  ArrowLeft,
  Info,
} from "lucide-react";

import {
  getCurrentMember,
  logoutMember,
} from "@/lib/memberAuth";

const DEFAULT_PREFERENCES = {
  emailUpdates: true,
  jobAlerts: true,
  applicationUpdates: true,
  profileReminders: true,
};

function getPreferencesKey(memberId) {
  return `careersphere-notification-preferences-${memberId}`;
}

export default function CandidateSettingsPage() {
  const router = useRouter();

  const [member, setMember] = useState(null);
  const [preferences, setPreferences] = useState(
    DEFAULT_PREFERENCES
  );
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) return;

      const currentMember = getCurrentMember();

      if (!currentMember) {
        router.replace("/signin");
        return;
      }

      setMember(currentMember);

      try {
        const saved = localStorage.getItem(
          getPreferencesKey(currentMember.id)
        );

        if (saved) {
          setPreferences({
            ...DEFAULT_PREFERENCES,
            ...JSON.parse(saved),
          });
        }
      } catch (error) {
        console.error("Unable to load notification preferences:", error);
      }

      setLoaded(true);
    });

    return () => {
      cancelled = true;
    };
  }, [router]);

  function handlePreferenceChange(key, checked) {
    setPreferences((current) => ({
      ...current,
      [key]: checked,
    }));

    setMessage("");
  }

  function handleSavePreferences() {
    if (!member?.id) return;

    try {
      localStorage.setItem(
        getPreferencesKey(member.id),
        JSON.stringify(preferences)
      );

      setMessage("Your notification preferences have been saved.");
    } catch (error) {
      console.error("Unable to save preferences:", error);
      setMessage("Unable to save preferences in this browser.");
    }
  }

  function handleLogout() {
    const confirmed = window.confirm(
      "Are you sure you want to log out of CareerSphere?"
    );

    if (!confirmed) return;

    logoutMember();
    router.replace("/signin");
  }

  if (!loaded) {
    return (
      <div className="cs-page">
        <div className="cs-panel">
          Loading account settings...
        </div>
      </div>
    );
  }

  if (!member) return null;

  const memberInitials = (member.name || "Candidate")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  const notificationItems = [
    {
      key: "emailUpdates",
      title: "Email updates",
      description:
        "General CareerSphere product and account updates.",
      icon: Mail,
    },
    {
      key: "jobAlerts",
      title: "Job alerts",
      description:
        "Updates about job opportunities and saved searches.",
      icon: BriefcaseBusiness,
    },
    {
      key: "applicationUpdates",
      title: "Application updates",
      description:
        "Reminders and updates related to your application records.",
      icon: FileText,
    },
    {
      key: "profileReminders",
      title: "Profile reminders",
      description:
        "Reminders to complete your profile and career information.",
      icon: Sparkles,
    },
  ];

  return (
    <div className="cs-page cs-settings-page">
      <section className="cs-welcome-section">
        <div>
          <p className="cs-eyebrow">ACCOUNT PREFERENCES</p>
          <h1>Settings</h1>
          <p>
            Manage your account information and notification preferences.
          </p>
        </div>

        <Link
          href="/candidate/dashboard"
          className="cs-settings-back"
        >
          <ArrowLeft size={17} />
          Back to Dashboard
        </Link>
      </section>

      {/* ACCOUNT INFORMATION */}
      <section className="cs-panel cs-settings-panel">
        <div className="cs-settings-heading">
          <div className="cs-settings-heading-icon">
            <UserRound size={21} />
          </div>

          <div>
            <h2>Account information</h2>
            <p>
              Your registered CareerSphere member details.
            </p>
          </div>
        </div>

        <div className="cs-account-card">
          <div className="cs-account-avatar">
            {memberInitials || "C"}
          </div>

          <div>
            <h3>{member.name || "Candidate"}</h3>
            <p>CareerSphere Member</p>
            <span>
              Member since{" "}
              {member.createdAt
                ? new Date(member.createdAt).toLocaleDateString(
                    "en-IN",
                    {
                      month: "long",
                      year: "numeric",
                    }
                  )
                : "Date unavailable"}
            </span>
          </div>
        </div>

        <div className="cs-settings-fields">
          <div className="cs-settings-field">
            <span className="cs-settings-field-label">
              <Mail size={16} />
              Registered email
            </span>

            <div className="cs-settings-value">
              <span>{member.email || "Not available"}</span>

              <span className="cs-verification-label">
                <ShieldCheck size={15} />
                {member.emailVerified ? "Verified" : "Not verified"}
              </span>
            </div>
          </div>

          <div className="cs-settings-field">
            <span className="cs-settings-field-label">
              <Phone size={16} />
              Registered mobile
            </span>

            <div className="cs-settings-value">
              <span>{member.mobile || "Not available"}</span>

              <span className="cs-verification-label">
                <ShieldCheck size={15} />
                {member.mobileVerified ? "Verified" : "Not verified"}
              </span>
            </div>
          </div>
        </div>

        <div className="cs-settings-info">
          <Info size={17} />

          <p>
            Account identity details are read-only in this frontend
            version. Secure email/mobile changes will be added with
            backend verification.
          </p>
        </div>

        <Link
          href="/candidate/profile"
          className="cs-settings-secondary-link"
        >
          Manage professional profile
        </Link>
      </section>

      {/* NOTIFICATION PREFERENCES */}
      <section className="cs-panel cs-settings-panel">
        <div className="cs-settings-heading">
          <div className="cs-settings-heading-icon">
            <Bell size={21} />
          </div>

          <div>
            <h2>Notification preferences</h2>
            <p>
              Choose which types of updates you want to receive.
            </p>
          </div>
        </div>

        <div className="cs-notification-settings-list">
          {notificationItems.map((item) => {
            const Icon = item.icon;

            return (
              <div
                className="cs-notification-setting"
                key={item.key}
              >
                <div className="cs-notification-setting-icon">
                  <Icon size={19} />
                </div>

                <div className="cs-notification-setting-copy">
                  <strong>{item.title}</strong>
                  <p>{item.description}</p>
                </div>

                <label className="cs-toggle" htmlFor={`pref-${item.key}`}>
                  <input
                    id={`pref-${item.key}`}
                    name={item.key}
                    type="checkbox"
                    aria-label={item.title}
                    checked={Boolean(preferences[item.key])}
                    onChange={(event) =>
                      handlePreferenceChange(
                        item.key,
                        event.target.checked
                      )
                    }
                  />

                  <span className="cs-toggle-slider" />
                </label>
              </div>
            );
          })}
        </div>

        <div className="cs-settings-save-row">
          <div>
            {message && (
              <p className="cs-settings-message" role="status">
                {message}
              </p>
            )}
          </div>

          <button
            type="button"
            className="cs-primary-button"
            onClick={handleSavePreferences}
          >
            <Save size={17} />
            Save Preferences
          </button>
        </div>

        <p className="cs-settings-footnote">
          These preferences are saved in this browser. Actual email
          and push notifications require backend notification services.
        </p>
      </section>

      {/* SECURITY */}
      <section className="cs-panel cs-settings-panel">
        <div className="cs-settings-heading">
          <div className="cs-settings-heading-icon">
            <ShieldCheck size={21} />
          </div>

          <div>
            <h2>Security and session</h2>
            <p>
              Manage your current CareerSphere sign-in session.
            </p>
          </div>
        </div>

        <div className="cs-security-notice">
          <Info size={19} />

          <div>
            <strong>Demo authentication is active</strong>
            <p>
              This version uses browser storage for the member
              session. Password management, secure authentication,
              and session management across devices require a backend.
            </p>
          </div>
        </div>

        <div className="cs-logout-row">
          <div>
            <strong>Sign out of CareerSphere</strong>
            <p>
              You will need to sign in again to access your workspace.
            </p>
          </div>

          <button
            type="button"
            className="cs-logout-button"
            onClick={handleLogout}
          >
            <LogOut size={17} />
            Log Out
          </button>
        </div>
      </section>
    </div>
  );
}
