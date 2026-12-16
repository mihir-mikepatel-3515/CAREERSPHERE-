"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import {
  UserRound,
  Mail,
  ShieldCheck,
  Bell,
  BriefcaseBusiness,
  FileText,
  Sparkles,
  LogOut,
  Save,
  ArrowLeft,
  Lock,
  Crown,
  Download,
  Trash2,
  MailCheck,
  CheckCircle2,
} from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { PLANS, getPlanConfig, getUserPlan } from "@/lib/planFeatures";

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
  const {
    ready,
    currentUser: member,
    changePassword,
    updateAccount,
    resendVerification,
    exportMyData,
    deleteAccount,
    logoutUser,
  } = useAuth();
  const toast = useToast();

  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [accountForm, setAccountForm] = useState({
    name: "",
    email: "",
    mobile: "",
  });
  const [savingAccount, setSavingAccount] = useState(false);
  const [verificationLink, setVerificationLink] = useState("");
  const [sendingVerify, setSendingVerify] = useState(false);
  const [switchingPlan, setSwitchingPlan] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState("");

  const [pwForm, setPwForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [savingPw, setSavingPw] = useState(false);
  const [pwError, setPwError] = useState("");
  const [pwSuccess, setPwSuccess] = useState("");

  useEffect(() => {
    if (!ready) return;
    if (!member) {
      router.replace("/login");
      return;
    }

    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setAccountForm({
        name: member.name || "",
        email: member.email || "",
        mobile: member.mobile || "",
      });
      try {
        const saved = localStorage.getItem(getPreferencesKey(member.id));
        if (saved) {
          setPreferences({
            ...DEFAULT_PREFERENCES,
            ...JSON.parse(saved),
          });
        }
      } catch (error) {
        console.error("Unable to load notification preferences:", error);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [ready, member, router]);

  async function handleSaveAccount(event) {
    event.preventDefault();
    if (savingAccount) return;
    setSavingAccount(true);

    const res = await updateAccount({
      name: accountForm.name.trim(),
      email: accountForm.email.trim().toLowerCase(),
      mobile: accountForm.mobile.trim(),
    });
    setSavingAccount(false);

    if (!res?.success) {
      toast.error(res?.message || "Unable to update account details.");
      return;
    }

    toast.success("Account details updated.");
  }

  async function handleResendVerification() {
    if (sendingVerify) return;
    setSendingVerify(true);
    const res = await resendVerification();
    setSendingVerify(false);

    if (!res?.success) {
      toast.error(res?.message || "Unable to generate verification link.");
      return;
    }

    setVerificationLink(res.verificationPath || "");
    toast.success("Verification link issued! Click below to confirm your email.");
  }

  async function handleSwitchPlan(targetPlan) {
    if (switchingPlan) return;
    setSwitchingPlan(true);
    const res = await updateAccount({ plan: targetPlan });
    setSwitchingPlan(false);

    if (!res?.success) {
      toast.error(res?.message || "Unable to switch plan.");
      return;
    }

    toast.success(
      targetPlan === "pro"
        ? "Upgraded to CareerSphere Pro Plan!"
        : "Switched to CareerSphere Free Plan."
    );
  }

  async function handleChangePassword(event) {
    event.preventDefault();
    if (savingPw) return;
    setPwError("");
    setPwSuccess("");
    setSavingPw(true);

    const res = await changePassword(pwForm);
    setSavingPw(false);

    if (!res?.success) {
      const err = res?.message || "Unable to update password.";
      setPwError(err);
      toast.error(err);
      return;
    }

    setPwForm({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });
    setPwSuccess("Password updated successfully.");
    toast.success("Password updated successfully.");
  }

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
      toast.success("Notification preferences saved.");
    } catch {
      toast.error("Unable to save preferences in this browser.");
    }
  }

  async function handleExportJson() {
    if (exporting) return;
    setExporting(true);
    const res = await exportMyData();
    setExporting(false);
    if (res?.success) {
      toast.success("Exported your CareerSphere data (JSON).");
    } else {
      toast.error(res?.message || "Unable to export data.");
    }
  }

  async function handleDeleteAccount(event) {
    event.preventDefault();
    if (deleting) return;
    setDeleting(true);

    const res = await deleteAccount(deleteConfirm);
    setDeleting(false);

    if (!res?.success) {
      toast.error(res?.message || "Unable to delete account.");
      return;
    }

    toast.success("Account deleted permanently.");
    router.replace("/register");
  }

  async function handleLogout() {
    const confirmed = window.confirm(
      "Are you sure you want to log out of CareerSphere?"
    );
    if (!confirmed) return;

    await logoutUser();
    toast.info("Signed out of CareerSphere.");
    router.replace("/login");
  }

  if (!ready) {
    return (
      <div className="cs-page">
        <div className="cs-panel">Loading account settings...</div>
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

  const activePlanId = getUserPlan(member);
  const activePlan = getPlanConfig(activePlanId);

  const notificationItems = [
    {
      key: "emailUpdates",
      title: "Email updates",
      description: "General CareerSphere product and account updates.",
      icon: Mail,
    },
    {
      key: "jobAlerts",
      title: "Job alerts",
      description: "Updates about job opportunities and saved searches.",
      icon: BriefcaseBusiness,
    },
    {
      key: "applicationUpdates",
      title: "Application updates",
      description: "Reminders and updates related to your application records.",
      icon: FileText,
    },
    {
      key: "profileReminders",
      title: "Profile reminders",
      description: "Reminders to complete your profile and career information.",
      icon: Sparkles,
    },
  ];

  return (
    <div className="cs-page cs-settings-page">
      <section className="cs-welcome-section">
        <div>
          <p className="cs-eyebrow">ACCOUNT &amp; PLAN MANAGEMENT</p>
          <h1>Settings</h1>
          <p>
            Edit account credentials, verify your email, manage your plan, and export or delete your data.
          </p>
        </div>

        <Link href="/candidate/dashboard" className="cs-settings-back">
          <ArrowLeft size={17} />
          Back to Dashboard
        </Link>
      </section>

      {/* 1. EDIT ACCOUNT & EMAIL VERIFICATION */}
      <section className="cs-panel cs-settings-panel">
        <div className="cs-settings-heading">
          <div className="cs-settings-heading-icon">
            <UserRound size={21} />
          </div>

          <div>
            <h2>Account Details &amp; Verification</h2>
            <p>Update your CareerSphere identity and email verification status.</p>
          </div>
        </div>

        <div className="cs-account-card">
          <div className="cs-account-avatar">{memberInitials || "C"}</div>

          <div>
            <h3>{member.name || "Candidate"}</h3>
            <p>
              {member.role === "admin" ? "Administrator" : "Member"} ·{" "}
              <strong>{activePlan.label}</strong>
            </p>
            <span>
              Member since{" "}
              {member.createdAt
                ? new Date(member.createdAt).toLocaleDateString("en-IN", {
                    month: "long",
                    year: "numeric",
                  })
                : "Date unavailable"}
            </span>
          </div>
        </div>

        <form className="cs-password-form" onSubmit={handleSaveAccount}>
          <div className="cs-password-grid">
            <div className="cs-field">
              <label htmlFor="acc-name">Full Name</label>
              <input
                id="acc-name"
                type="text"
                value={accountForm.name}
                onChange={(e) => setAccountForm((f) => ({ ...f, name: e.target.value }))}
                minLength={2}
                required
              />
            </div>

            <div className="cs-field">
              <label htmlFor="acc-email">
                Email Address{" "}
                <span className="cs-verification-inline">
                  ({member.emailVerified ? "Verified" : "Unverified"})
                </span>
              </label>
              <input
                id="acc-email"
                type="email"
                value={accountForm.email}
                onChange={(e) => setAccountForm((f) => ({ ...f, email: e.target.value }))}
                required
              />
            </div>

            <div className="cs-field">
              <label htmlFor="acc-mobile">Mobile Number</label>
              <input
                id="acc-mobile"
                type="tel"
                value={accountForm.mobile}
                onChange={(e) => setAccountForm((f) => ({ ...f, mobile: e.target.value }))}
                placeholder="Optional contact number"
              />
            </div>
          </div>

          <div className="cs-settings-save-row" style={{ marginTop: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              {member.emailVerified ? (
                <span className="cs-verification-label">
                  <ShieldCheck size={15} /> Email Verified
                </span>
              ) : (
                <button
                  type="button"
                  className="cs-secondary-button"
                  onClick={handleResendVerification}
                  disabled={sendingVerify}
                >
                  <MailCheck size={16} />
                  {sendingVerify ? "Generating Link..." : "Verify Email Address"}
                </button>
              )}

              {verificationLink && (
                <Link href={verificationLink} className="cs-primary-button">
                  Confirm Verification Now
                </Link>
              )}
            </div>

            <button type="submit" className="cs-primary-button" disabled={savingAccount}>
              <Save size={16} />
              {savingAccount ? "Saving..." : "Save Account Details"}
            </button>
          </div>
        </form>
      </section>

      {/* 2. SUBSCRIPTION PLAN (FREE vs PRO) */}
      <section className="cs-panel cs-settings-panel">
        <div className="cs-settings-heading">
          <div className="cs-settings-heading-icon">
            <Crown size={21} />
          </div>

          <div>
            <h2>Plan &amp; Feature Access</h2>
            <p>Manage your Free vs Pro tier limits across CareerSphere studios.</p>
          </div>
        </div>

        <div className="cs-plan-grid">
          {["free", "pro"].map((planKey) => {
            const plan = PLANS[planKey];
            const isCurrent = activePlanId === planKey;
            return (
              <div
                key={planKey}
                className={`cs-plan-card ${isCurrent ? "is-current" : ""}`}
              >
                <div className="cs-plan-card-head">
                  <div>
                    <span className="cs-eyebrow">{isCurrent ? "ACTIVE PLAN" : "AVAILABLE TIER"}</span>
                    <h3>{plan.label}</h3>
                  </div>
                  <strong>{plan.priceLabel}</strong>
                </div>

                <ul className="cs-plan-list">
                  {plan.highlights.map((item) => (
                    <li key={item}>
                      <CheckCircle2 size={14} /> {item}
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  className={isCurrent ? "cs-secondary-button" : "cs-primary-button"}
                  disabled={isCurrent || switchingPlan}
                  onClick={() => handleSwitchPlan(planKey)}
                >
                  {isCurrent
                    ? "Current Plan"
                    : switchingPlan
                      ? "Updating Plan..."
                      : planKey === "pro"
                        ? "Upgrade to Pro"
                        : "Switch to Free"}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. CHANGE PASSWORD & SIGN OUT */}
      <section className="cs-panel cs-settings-panel">
        <div className="cs-settings-heading">
          <div className="cs-settings-heading-icon">
            <Lock size={21} />
          </div>

          <div>
            <h2>Change password</h2>
            <p>Verify your current password before setting a new one.</p>
          </div>
        </div>

        <form className="cs-password-form" onSubmit={handleChangePassword}>
          <div className="cs-password-grid">
            <div className="cs-field">
              <label htmlFor="settings-current-pw">Current Password</label>
              <input
                id="settings-current-pw"
                type="password"
                value={pwForm.currentPassword}
                onChange={(e) => {
                  setPwForm((p) => ({ ...p, currentPassword: e.target.value }));
                  setPwError("");
                  setPwSuccess("");
                }}
                placeholder="Enter current password"
                required
              />
            </div>

            <div className="cs-field">
              <label htmlFor="settings-new-pw">New Password</label>
              <input
                id="settings-new-pw"
                type="password"
                value={pwForm.newPassword}
                onChange={(e) => {
                  setPwForm((p) => ({ ...p, newPassword: e.target.value }));
                  setPwError("");
                  setPwSuccess("");
                }}
                placeholder="At least 8 characters"
                minLength={8}
                required
              />
            </div>

            <div className="cs-field">
              <label htmlFor="settings-confirm-pw">Confirm New Password</label>
              <input
                id="settings-confirm-pw"
                type="password"
                value={pwForm.confirmPassword}
                onChange={(e) => {
                  setPwForm((p) => ({ ...p, confirmPassword: e.target.value }));
                  setPwError("");
                  setPwSuccess("");
                }}
                placeholder="Re-enter new password"
                minLength={8}
                required
              />
            </div>
          </div>

          {pwError && (
            <p className="cs-contact-error" role="alert">
              {pwError}
            </p>
          )}
          {pwSuccess && (
            <p className="cs-settings-message" role="status">
              {pwSuccess}
            </p>
          )}

          <div className="cs-settings-save-row">
            <span className="cs-settings-footnote">
              Minimum 8 characters; must differ from your current password.
            </span>
            <button type="submit" className="cs-primary-button" disabled={savingPw}>
              <ShieldCheck size={17} />
              {savingPw ? "Updating..." : "Update Password"}
            </button>
          </div>
        </form>

        <div className="cs-logout-row" style={{ marginTop: 18 }}>
          <div>
            <strong>Sign out of CareerSphere</strong>
            <p>You will need to sign in again to access your workspace.</p>
          </div>

          <button type="button" className="cs-logout-button" onClick={handleLogout}>
            <LogOut size={17} />
            Sign Out
          </button>
        </div>
      </section>

      {/* 4. NOTIFICATION PREFERENCES */}
      <section className="cs-panel cs-settings-panel">
        <div className="cs-settings-heading">
          <div className="cs-settings-heading-icon">
            <Bell size={21} />
          </div>

          <div>
            <h2>Notification preferences</h2>
            <p>Choose which types of updates you want to receive.</p>
          </div>
        </div>

        <div className="cs-notification-settings-list">
          {notificationItems.map((item) => {
            const Icon = item.icon;
            return (
              <div className="cs-notification-setting" key={item.key}>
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
                      handlePreferenceChange(item.key, event.target.checked)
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
      </section>

      {/* 5. DATA EXPORT (JSON) & ACCOUNT DELETION */}
      <section className="cs-panel cs-settings-panel cs-danger-panel">
        <div className="cs-settings-heading">
          <div className="cs-settings-heading-icon">
            <Download size={21} />
          </div>

          <div>
            <h2>Data Export &amp; Account Removal</h2>
            <p>Download all of your Master Profile, resumes, and account data as JSON, or permanently delete your account.</p>
          </div>
        </div>

        <div className="cs-data-export-row">
          <div>
            <strong>Export My Data (JSON)</strong>
            <p>Includes your account info, Master Profile, resumes, cover letters, portfolios, and job tracker records.</p>
          </div>

          <button
            type="button"
            className="cs-secondary-button"
            onClick={handleExportJson}
            disabled={exporting}
          >
            <Download size={16} />
            {exporting ? "Preparing JSON..." : "Export My Data (JSON)"}
          </button>
        </div>

        <form className="cs-delete-account-box" onSubmit={handleDeleteAccount}>
          <div>
            <strong>Delete Account Permanently</strong>
            <p>
              Type <code>DELETE</code> to confirm permanent removal of your account and server session.
            </p>
          </div>

          <div className="cs-delete-account-controls">
            <input
              type="text"
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              placeholder='Type "DELETE"'
              aria-label='Type "DELETE" to confirm account removal'
            />
            <button
              type="submit"
              className="cs-danger-button"
              disabled={deleting || deleteConfirm.trim().toUpperCase() !== "DELETE"}
            >
              <Trash2 size={16} />
              {deleting ? "Deleting..." : "Delete Account"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
