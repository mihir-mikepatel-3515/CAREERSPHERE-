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
  Download,
  Upload,
  Trash2,
  MailCheck,
} from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { getProfileData, saveProfileData } from "@/lib/profileManager";
import { getResumeCollection, saveResumeCollection } from "@/services/resumeService";
import { listCoverLetters, saveCoverLetters } from "@/services/coverLetterService";
import { getPortfolioCollection } from "@/services/portfolioService";
import { getApplications, getSavedJobs } from "@/lib/storage";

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
  const [exporting, setExporting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState("");
  const [exportDialog, setExportDialog] = useState(false);
  const [exportSections, setExportSections] = useState({ account: true, masterProfile: true, resumes: true, coverLetters: true, portfolios: true, jobTracker: true, savedJobs: true });
  const [importDialog, setImportDialog] = useState(false);
  const [importBundle, setImportBundle] = useState(null);
  const [importSections, setImportSections] = useState({});
  const [importModes, setImportModes] = useState({});
  const [importSummary, setImportSummary] = useState(null);
  const [exportEmailInput, setExportEmailInput] = useState("");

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
      toast.error(res?.message || "Unable to send confirmation email.");
      return;
    }

    setVerificationLink("sent");
    toast.success(res.message || "Confirmation email sent! Check your inbox.");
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

  function buildExportBundle(selected = exportSections) {
    const all = {
      account: { id: member.id, name: member.name, email: member.email, mobile: member.mobile || "" },
      masterProfile: getProfileData(), resumes: getResumeCollection(), coverLetters: listCoverLetters(),
      portfolios: getPortfolioCollection(), jobTracker: getApplications(), savedJobs: getSavedJobs(),
    };
    return { version: 1, exportedAt: new Date().toISOString(), sections: Object.fromEntries(Object.entries(all).filter(([key]) => selected[key])) };
  }

  function handleExportJson() {
    setExportEmailInput(member?.email || "");
    setExportDialog(true);
  }

  function downloadSelectedExport() {
    try {
      const blob = new Blob([JSON.stringify(buildExportBundle(), null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a"); anchor.href = url; anchor.download = `careersphere-export-${new Date().toISOString().slice(0, 10)}.json`; anchor.click();
      URL.revokeObjectURL(url); setExportDialog(false); toast.success("Selected data exported.");
    } catch { toast.error("Unable to export selected data."); }
  }

  async function sendExportToEmail(event) {
    event.preventDefault();
    const email = String(exportEmailInput || "").trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) { toast.error("Enter a valid email address."); return; }
    setExporting(true);
    try {
      const response = await fetch("/api/auth/export-email", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, bundle: buildExportBundle() }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Email delivery is unavailable.");
      setExportDialog(false); toast.success("Your export was sent by email.");
    } catch (error) { toast.error(error.message || "Unable to email this export."); }
    finally { setExporting(false); }
  }

  function readImportFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const bundle = JSON.parse(String(reader.result || ""));
        if (bundle?.version !== 1 || !bundle.sections || typeof bundle.sections !== "object") throw new Error("Unsupported export format or version.");
        const response = await fetch("/api/auth/import-data", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(bundle) });
        const validated = await response.json();
        if (!response.ok) throw new Error(validated.message || "Import validation failed.");
        const safeBundle = validated.bundle;
        const sectionKeys = Object.keys(safeBundle.sections);
        if (!sectionKeys.length) throw new Error("The file contains no recognized data sections.");
        setImportSummary(null);
        setImportBundle(safeBundle); setImportSections(Object.fromEntries(sectionKeys.map((key) => [key, true]))); setImportModes(Object.fromEntries(sectionKeys.map((key) => [key, "merge"])));
      } catch (error) { toast.error(error.message || "Invalid import file."); }
    };
    reader.readAsText(file);
  }

  async function applyImport() {
    if (!importBundle) return;
    const incoming = importBundle.sections; const summary = { added: 0, skipped: 0, failed: 0 }; const idMap = new Map();
    const copyRows = (key, current, rows) => {
      if (!Array.isArray(rows)) throw new Error(`Invalid ${key} section.`);
      const signature = (row) => String(row.title || row.jobTitle || row.email || row.jobId || row.skillName || row.url || row.id || JSON.stringify(row)).toLowerCase();
      const makeRow = (row) => { const id = crypto.randomUUID(); if (row.id) idMap.set(String(row.id), id); return { ...row, id }; };
      if (importModes[key] === "replace") { summary.added += rows.length; return rows.map(makeRow); }
      const next = [...current]; const seen = new Set(current.map(signature));
      rows.forEach((row) => { const keyValue = signature(row); if (seen.has(keyValue)) summary.skipped += 1; else { next.push(makeRow(row)); seen.add(keyValue); summary.added += 1; } });
      return next;
    };
    try {
      for (const key of Object.keys(importSections).filter((name) => importSections[name])) {
        const data = incoming[key];
        if (key === "account") { const result = await updateAccount({ name: String(data?.name || member.name).slice(0, 80), mobile: String(data?.mobile || "").slice(0, 24) }); if (!result?.success) throw new Error(result?.message || "Unable to import account information."); summary.added += 1; continue; }
        if (key === "masterProfile") { if (!data || typeof data !== "object") throw new Error("Invalid Master Profile section."); saveProfileData(data); summary.added += 1; }
        else if (key === "resumes") { const current = getResumeCollection(); const imported = Array.isArray(data) ? data : data.resumes; const rows = copyRows(key, current.resumes || [], imported || []); saveResumeCollection({ ...current, resumes: rows, activeResumeId: rows[0]?.id || null }); }
        else if (key === "coverLetters") saveCoverLetters(copyRows(key, listCoverLetters(), Array.isArray(data) ? data : []));
        else if (key === "portfolios") { const current = getPortfolioCollection(); const rows = copyRows(key, current.portfolios || [], Array.isArray(data) ? data : data.portfolios || []); localStorage.setItem(`careersphere-portfolios-${member.id}`, JSON.stringify({ ...current, portfolios: rows, activePortfolioId: rows[0]?.id || null })); }
        else if (key === "jobTracker") { const rows = copyRows(key, getApplications(), Array.isArray(data) ? data : []).map((row) => ({ ...row, resume: row.resume ? { ...row.resume, resumeId: idMap.get(String(row.resume.resumeId)) || row.resume.resumeId } : row.resume, coverLetterId: row.coverLetterId ? idMap.get(String(row.coverLetterId)) || row.coverLetterId : row.coverLetterId })); localStorage.setItem(`careersphere-applications-${member.id}`, JSON.stringify(rows)); }
        else if (key === "savedJobs") { const rows = copyRows(key, getSavedJobs(), Array.isArray(data) ? data : []); localStorage.setItem(`careersphere-saved-jobs-${member.id}`, JSON.stringify(rows)); }
      }
      if (typeof window !== "undefined") window.dispatchEvent(new Event("storage"));
      setImportSummary({ ...summary });
      setImportBundle(null);
      toast.success(`Import complete: ${summary.added} added, ${summary.skipped} skipped, ${summary.failed} failed.`);
    } catch (error) {
      summary.failed += 1;
      setImportSummary({ ...summary });
      toast.error(`Import stopped: ${error.message}. ${summary.added} added, ${summary.skipped} skipped, ${summary.failed} failed.`);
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
          <p className="cs-eyebrow">ACCOUNT SETTINGS</p>
          <h1>Settings</h1>
          <p>
            Edit your account, update security preferences, and manage your data.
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
            <p>{member.role === "admin" ? "Administrator" : "Member Account"}</p>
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
                  {sendingVerify ? "Sending Email..." : "Resend Confirmation Email"}
                </button>
              )}

              {verificationLink === "sent" && !member.emailVerified && (
                <span className="cs-verification-inline">
                  Check your inbox to confirm your email.
                </span>
              )}
            </div>

            <button type="submit" className="cs-primary-button" disabled={savingAccount}>
              <Save size={16} />
              {savingAccount ? "Saving..." : "Save Account Details"}
            </button>
          </div>
        </form>
      </section>

      {/* CHANGE PASSWORD & SIGN OUT */}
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
            <p>Choose the data sections to export or import. Account deletion is managed separately below.</p>
          </div>
        </div>

        <div className="cs-data-export-row">
          <div>
            <strong>Export or Import My Data</strong>
            <p>Select individual sections for a portable JSON backup.</p>
          </div>

          <button
            type="button"
            className="cs-secondary-button"
            onClick={handleExportJson}
            disabled={exporting}
          >
            <Download size={16} />
            Export My Data
          </button>
          <button type="button" className="cs-secondary-button" onClick={() => { setImportSummary(null); setImportBundle(null); setImportDialog(true); }}>
            <Upload size={16} /> Import Data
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

      {exportDialog && (
        <div className="cs-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setExportDialog(false); }}>
          <section className="cs-modal" role="dialog" aria-modal="true" aria-labelledby="cs-export-title">
            <h2 id="cs-export-title">Export selected data</h2>
            <label><input type="checkbox" checked={Object.values(exportSections).every(Boolean)} onChange={(event) => setExportSections(Object.fromEntries(Object.keys(exportSections).map((key) => [key, event.target.checked])))} /> Select All</label>
            <div className="cs-settings-export-options">{Object.entries({ account: "Account info", masterProfile: "Master Profile", resumes: "Resumes", coverLetters: "Cover Letters", portfolios: "Portfolios", jobTracker: "Job Tracker records", savedJobs: "Saved jobs" }).map(([key, label]) => <label key={key}><input type="checkbox" checked={Boolean(exportSections[key])} onChange={(event) => setExportSections((current) => ({ ...current, [key]: event.target.checked }))} /> {label}</label>)}</div>
            <div className="cs-settings-save-row"><button type="button" className="cs-secondary-button" onClick={() => setExportDialog(false)}>Cancel</button><button type="button" className="cs-primary-button" disabled={exporting || !Object.values(exportSections).some(Boolean)} onClick={downloadSelectedExport}>Download file</button></div>
            <form className="cs-settings-save-row" onSubmit={sendExportToEmail}>
              <input
                name="email"
                type="email"
                required
                value={exportEmailInput}
                onChange={(event) => setExportEmailInput(event.target.value)}
                placeholder={member.email ? "Email address" : "Enter email address to receive JSON export"}
                aria-label="Email address for export"
              />
              <button type="submit" className="cs-secondary-button" disabled={exporting || !Object.values(exportSections).some(Boolean)}>
                {exporting ? "Sending..." : "Send to my email"}
              </button>
            </form>
            {!member.email && <p className="cs-inline-muted-note">No email is saved on your account. Enter one above to receive your JSON backup by email.</p>}
          </section>
        </div>
      )}

      {importDialog && (
        <div className="cs-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) { setImportDialog(false); setImportBundle(null); setImportSummary(null); } }}>
          <section className="cs-modal" role="dialog" aria-modal="true" aria-labelledby="cs-import-title">
            <h2 id="cs-import-title">Import CareerSphere data</h2>
            {importSummary && (
              <div className="cs-inline-info" role="status">
                <strong>Import summary:</strong> {importSummary.added} added · {importSummary.skipped} skipped · {importSummary.failed} failed
              </div>
            )}
            {!importBundle ? (
              <>
                <label>Choose a JSON export file<input type="file" accept="application/json,.json" onChange={(event) => readImportFile(event.target.files?.[0])} /></label>
                <div className="cs-settings-save-row">
                  <button type="button" className="cs-secondary-button" onClick={() => { setImportSummary(null); setImportDialog(false); }}>Close</button>
                </div>
              </>
            ) : (
              <>
                <p>File version {importBundle.version}; choose sections and how to handle existing records.</p>
                {Object.keys(importSections).map((key) => (
                  <div className="cs-settings-import-option" key={key}>
                    <label>
                      <input type="checkbox" checked={Boolean(importSections[key])} onChange={(event) => setImportSections((current) => ({ ...current, [key]: event.target.checked }))} />{" "}
                      {key}
                    </label>
                    {key !== "account" && (
                      <select aria-label={`${key} import mode`} value={importModes[key] || "merge"} onChange={(event) => setImportModes((current) => ({ ...current, [key]: event.target.value }))}>
                        <option value="merge">Merge (skip duplicates)</option>
                        <option value="replace">Replace</option>
                      </select>
                    )}
                  </div>
                ))}
                <div className="cs-settings-save-row">
                  <button type="button" className="cs-secondary-button" onClick={() => { setImportBundle(null); setImportSummary(null); setImportDialog(false); }}>Cancel</button>
                  <button type="button" className="cs-primary-button" onClick={applyImport}>Import selected data</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
