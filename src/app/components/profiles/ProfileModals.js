"use client";

import { useEffect, useState } from "react";
import { RotateCcw, X } from "lucide-react";
import s from "./Profiles.module.css";

function ModalShell({ title, onClose, children }) {
  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") onClose?.();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className={s.backdrop} onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className={s.modal} role="dialog" aria-modal="true" aria-label={title}>
        <div className={s.modalHead}>
          <h2>{title}</h2>
          <button type="button" className={s.iconBtn} aria-label="Close modal" onClick={onClose}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function CreateProfileModal({ profiles = [], onClose, onCreated }) {
  const available = profiles.filter((p) => p.status === "available");
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [mode, setMode] = useState("blank");
  const [sourceId, setSourceId] = useState(available[0]?.id || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Enter a profile name.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const resp = await fetch("/api/profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileName: name.trim(),
          professionalTitle: title.trim(),
          description: description.trim(),
          mode,
          sourceProfileId: mode === "duplicate" ? sourceId : null,
          activate: true,
        }),
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(json.message || "Could not create profile.");
      onCreated?.(json.profile);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalShell title="Create New Profile" onClose={onClose}>
      <form onSubmit={submit} style={{ display: "grid", gap: 14 }}>
        <div className={s.field}>
          <label htmlFor="new-profile-name">Profile Name *</label>
          <input id="new-profile-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Full Stack Developer Profile" required />
        </div>
        <div className={s.field}>
          <label htmlFor="new-profile-title">Professional Title</label>
          <input id="new-profile-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Senior Full Stack Engineer" />
        </div>
        <div className={s.field}>
          <label htmlFor="new-profile-desc">Description</label>
          <textarea id="new-profile-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional focus or target roles" />
        </div>

        <div className={s.choiceGrid}>
          <button type="button" className={`${s.choiceCard} ${mode === "blank" ? s.choiceCardActive : ""}`} onClick={() => setMode("blank")}>
            <strong>Start From Scratch</strong>
            <small style={{ color: "var(--text-secondary)" }}>Create a completely blank 0% profile.</small>
          </button>
          <button type="button" className={`${s.choiceCard} ${mode === "duplicate" ? s.choiceCardActive : ""}`} onClick={() => setMode("duplicate")} disabled={!available.length}>
            <strong>Duplicate Existing Profile</strong>
            <small style={{ color: "var(--text-secondary)" }}>Copy approved data from another profile.</small>
          </button>
        </div>

        {mode === "duplicate" && (
          <div className={s.field}>
            <label htmlFor="dup-source-profile">Source Profile</label>
            <select id="dup-source-profile" value={sourceId} onChange={(e) => setSourceId(e.target.value)}>
              {available.map((p) => (
                <option key={p.id} value={p.id}>{p.profileName} ({p.completionPercentage}%)</option>
              ))}
            </select>
          </div>
        )}

        {error && <p className={s.errorText} role="alert">{error}</p>}
        <div className={s.modalFoot}>
          <button type="button" className={s.headerBtn} onClick={onClose}>Cancel</button>
          <button type="submit" className={s.primaryBtn} disabled={busy}>{busy ? "Creating…" : "Create Profile"}</button>
        </div>
      </form>
    </ModalShell>
  );
}

export function RenameProfileModal({ profile, onClose, onSaved }) {
  const [name, setName] = useState(profile?.profileName || "");
  const [title, setTitle] = useState(profile?.professionalTitle || "");
  const [description, setDescription] = useState(profile?.description || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    if (!name.trim()) return setError("Enter a profile name.");
    setBusy(true);
    setError("");
    try {
      const resp = await fetch(`/api/profiles/${encodeURIComponent(profile.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "rename", profileName: name.trim(), professionalTitle: title.trim(), description: description.trim() }),
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(json.message || "Could not rename profile.");
      onSaved?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalShell title="Rename Profile" onClose={onClose}>
      <form onSubmit={submit} style={{ display: "grid", gap: 14 }}>
        <div className={s.field}>
          <label htmlFor="rename-profile-name">Profile Name *</label>
          <input id="rename-profile-name" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className={s.field}>
          <label htmlFor="rename-profile-title">Professional Title</label>
          <input id="rename-profile-title" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className={s.field}>
          <label htmlFor="rename-profile-desc">Description</label>
          <textarea id="rename-profile-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        {error && <p className={s.errorText} role="alert">{error}</p>}
        <div className={s.modalFoot}>
          <button type="button" className={s.headerBtn} onClick={onClose}>Cancel</button>
          <button type="submit" className={s.primaryBtn} disabled={busy}>{busy ? "Saving…" : "Save Changes"}</button>
        </div>
      </form>
    </ModalShell>
  );
}

export function ResetProfileModal({ profile, onClose, onReset }) {
  const [newName, setNewName] = useState("New Career Profile");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function confirm(e) {
    e.preventDefault();
    if (!newName.trim()) return setError("Enter a name for the new profile.");
    setBusy(true);
    setError("");
    try {
      const resp = await fetch(`/api/profiles/${encodeURIComponent(profile.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset", profileName: newName.trim() }),
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(json.message || "Could not reset profile.");
      onReset?.(json.activeProfileId);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalShell title="Start Fresh With a New Profile" onClose={onClose}>
      <form onSubmit={confirm} style={{ display: "grid", gap: 12 }}>
        <p style={{ margin: 0, fontSize: 14, color: "var(--text-secondary)" }}>
          Your existing career profile (<strong>{profile?.profileName}</strong>) will be safely archived. You can restore it at any time from My Profiles.
        </p>
        <ul className={s.preserveList}>
          <li>Existing Master Profile information</li>
          <li>Resumes and cover letters</li>
          <li>Portfolios and profile photo</li>
          <li>Saved jobs and application history</li>
        </ul>
        <div className={s.field}>
          <label htmlFor="reset-new-name">New Profile Name *</label>
          <input id="reset-new-name" value={newName} onChange={(e) => setNewName(e.target.value)} required />
        </div>
        {error && <p className={s.errorText} role="alert">{error}</p>}
        <div className={s.modalFoot}>
          <button type="button" className={s.headerBtn} onClick={onClose}>Cancel</button>
          <button type="submit" className={s.primaryBtn} disabled={busy}>{busy ? "Archiving…" : "Archive & Create New Profile"}</button>
        </div>
      </form>
    </ModalShell>
  );
}

export function DeleteProfileModal({ profile, onClose, onDeleted }) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const matches = typed.trim() === String(profile?.profileName || "").trim();

  async function submit(e) {
    e.preventDefault();
    if (!matches) return setError("Typed name does not match.");
    setBusy(true);
    setError("");
    try {
      const resp = await fetch(`/api/profiles/${encodeURIComponent(profile.id)}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmName: typed.trim() }),
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(json.message || "Could not permanently delete profile.");
      onDeleted?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalShell title="Permanently Delete Profile" onClose={onClose}>
      <form onSubmit={submit} style={{ display: "grid", gap: 12 }}>
        <p style={{ margin: 0, fontSize: 14, color: "var(--text-secondary)" }}>
          This permanently deletes <strong>{profile?.profileName}</strong> and its version history. Your CareerSphere account and other profiles will not be affected.
        </p>
        <div className={s.field}>
          <label htmlFor="delete-confirm-name">Type <strong>{profile?.profileName}</strong> to confirm</label>
          <input id="delete-confirm-name" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        </div>
        {error && <p className={s.errorText} role="alert">{error}</p>}
        <div className={s.modalFoot}>
          <button type="button" className={s.headerBtn} onClick={onClose}>Cancel</button>
          <button type="submit" className={s.dangerBtn} disabled={!matches || busy}>{busy ? "Deleting…" : "Permanently Delete"}</button>
        </div>
      </form>
    </ModalShell>
  );
}

export function VersionHistoryModal({ profile, onClose, onRestored }) {
  const [versions, setVersions] = useState(null);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  async function load() {
    setError("");
    const resp = await fetch(`/api/profiles/${encodeURIComponent(profile.id)}/versions`, { cache: "no-store" });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      setError(json.message || "Unable to load version history.");
      setVersions([]);
      return;
    }
    setVersions(json.versions || []);
  }

  useEffect(() => { queueMicrotask(() => { void load(); }); }, [profile.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function saveSnapshot() {
    setBusyId("new");
    try {
      const resp = await fetch(`/api/profiles/${encodeURIComponent(profile.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "snapshot", changeSummary: "Manual snapshot" }),
      });
      if (!resp.ok) throw new Error("Could not save snapshot.");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  async function restore(versionId) {
    setBusyId(versionId);
    try {
      const resp = await fetch(`/api/profiles/${encodeURIComponent(profile.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore_version", versionId }),
      });
      if (!resp.ok) throw new Error("Could not restore version.");
      onRestored?.();
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  return (
    <ModalShell title={`Version History · ${profile?.profileName}`} onClose={onClose}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <small style={{ color: "var(--text-secondary)" }}>Restoring creates a new current version without deleting later history.</small>
        <button type="button" className={s.headerBtn} disabled={busyId === "new"} onClick={saveSnapshot}>
          {busyId === "new" ? "Saving…" : "Save Snapshot"}
        </button>
      </div>
      {error && <p className={s.errorText} role="alert">{error}</p>}
      {!versions ? (
        <p style={{ color: "var(--text-secondary)" }}>Loading versions…</p>
      ) : versions.length === 0 ? (
        <p style={{ color: "var(--text-secondary)" }}>No snapshots saved yet. Click Save Snapshot to create the first version.</p>
      ) : (
        <div className={s.timeline}>
          {versions.map((v, idx) => (
            <div key={v.id} className={s.versionItem}>
              <div style={{ display: "grid", gap: 2 }}>
                <strong>v{v.version_number} {idx === 0 && <span className={s.activeBadge}>Current</span>}</strong>
                <small style={{ color: "var(--text-secondary)" }}>{v.change_summary} · {new Date(v.created_at).toLocaleString()}</small>
              </div>
              {idx > 0 && (
                <button type="button" className={s.headerBtn} disabled={busyId === v.id} onClick={() => restore(v.id)}>
                  <RotateCcw size={14} aria-hidden="true" />
                  Restore
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </ModalShell>
  );
}
