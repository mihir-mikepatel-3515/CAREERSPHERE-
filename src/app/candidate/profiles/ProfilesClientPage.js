"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Archive,
  Copy,
  Download,
  History,
  MoreVertical,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  CreateProfileModal,
  DeleteProfileModal,
  RenameProfileModal,
  ResetProfileModal,
  VersionHistoryModal,
} from "@/app/components/profiles/ProfileModals";
import s from "@/app/components/profiles/Profiles.module.css";

function initials(name) {
  const parts = String(name || "CP").trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || "C") + (parts[1]?.[0] || parts[0]?.[1] || "P")).toUpperCase();
}

function fmtDate(val) {
  if (!val) return "—";
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export default function ProfilesClientPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialFilter = searchParams.get("filter") === "archived" ? "archived" : "all";

  const [profiles, setProfiles] = useState([]);
  const [summary, setSummary] = useState({ totalProfiles: 0, availableProfiles: 0, archivedProfiles: 0, totalDocuments: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState(initialFilter);
  const [sort, setSort] = useState("updated");
  const [openMenuId, setOpenMenuId] = useState("");
  const [modal, setModal] = useState(null); // { type, profile }

  const loadProfiles = useCallback(async () => {
    setError("");
    try {
      const resp = await fetch("/api/profiles", { cache: "no-store" });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(json.message || "Unable to load career profiles.");
      setProfiles(json.profiles || []);
      setSummary(json.summary || { totalProfiles: 0, availableProfiles: 0, archivedProfiles: 0, totalDocuments: 0 });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { queueMicrotask(() => { void loadProfiles(); }); }, [loadProfiles]);

  useEffect(() => {
    if (!openMenuId) return;
    function onDown(e) {
      if (!e.target.closest?.(`[data-menu="${openMenuId}"]`)) setOpenMenuId("");
    }
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [openMenuId]);

  const visibleProfiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return profiles
      .filter((p) => (filter === "all" ? true : p.status === filter))
      .filter((p) => !q || `${p.profileName} ${p.professionalTitle}`.toLowerCase().includes(q))
      .slice()
      .sort((a, b) => {
        if (sort === "name") return a.profileName.localeCompare(b.profileName);
        if (sort === "created") return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
        return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
      });
  }, [profiles, search, filter, sort]);

  async function patchAction(profileId, body, redirectTo) {
    setError("");
    setOpenMenuId("");
    const resp = await fetch(`/api/profiles/${encodeURIComponent(profileId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      setError(json.message || "Action failed.");
      return;
    }
    window.dispatchEvent(new Event("careersphere-user-data-ready"));
    window.dispatchEvent(new Event("careersphere-profile-updated"));
    if (redirectTo) {
      router.push(redirectTo);
      return;
    }
    await loadProfiles();
  }

  async function duplicateProfile(profile) {
    setOpenMenuId("");
    setError("");
    const resp = await fetch("/api/profiles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profileName: `${profile.profileName} (Copy)`.slice(0, 120),
        professionalTitle: profile.professionalTitle || "",
        description: profile.description || "",
        mode: "duplicate",
        sourceProfileId: profile.id,
        activate: false,
      }),
    });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      setError(json.message || "Could not duplicate profile.");
      return;
    }
    await loadProfiles();
  }

  return (
    <div className={s.page}>
      <header className={s.pageHead}>
        <div>
          <h1>My Career Profiles</h1>
          <p>Create, manage and switch between your career profiles without losing your previous work.</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className={s.headerBtn} onClick={() => setFilter(filter === "archived" ? "all" : "archived")}>
            <Archive size={15} aria-hidden="true" />
            Archived Profiles ({summary.archivedProfiles})
          </button>
          <button type="button" className={s.primaryBtn} onClick={() => setModal({ type: "create" })}>
            <Plus size={16} aria-hidden="true" />
            Create New Profile
          </button>
        </div>
      </header>

      <section className={s.statsGrid} aria-label="Profile statistics">
        <div className={s.statCard}><small>Total Profiles</small><strong>{summary.totalProfiles}</strong></div>
        <div className={s.statCard}><small>Available Profiles</small><strong>{summary.availableProfiles}</strong></div>
        <div className={s.statCard}><small>Archived Profiles</small><strong>{summary.archivedProfiles}</strong></div>
        <div className={s.statCard}><small>Total Career Documents</small><strong>{summary.totalDocuments}</strong></div>
      </section>

      <div className={s.toolbar}>
        <input
          type="search"
          className={s.searchInput}
          placeholder="Search profiles by name or title…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search profiles"
        />
        {[["all", "All Profiles"], ["available", "Available"], ["archived", "Archived"]].map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`${s.filterBtn} ${filter === key ? s.filterBtnActive : ""}`}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
        <select className={s.filterBtn} value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort profiles">
          <option value="updated">Recently Updated</option>
          <option value="created">Recently Created</option>
          <option value="name">Name (A–Z)</option>
        </select>
      </div>

      {error && <p className={s.errorText} role="alert">{error}</p>}

      {loading ? (
        <p role="status" style={{ color: "var(--text-secondary)" }}>Loading your career profiles…</p>
      ) : (
        <section className={s.grid} aria-label="Career profiles">
          {visibleProfiles.map((p) => (
            <article key={p.id} className={`${s.card} ${p.isActive ? s.cardActive : ""} ${p.status === "archived" ? s.cardArchived : ""}`}>
              <div className={s.cardHead}>
                <span className={s.avatar}>{initials(p.profileName)}</span>
                <div className={s.cardTitleWrap}>
                  <h3>{p.profileName}</h3>
                  <p>{p.professionalTitle || "No professional title set"}</p>
                  <div style={{ display: "flex", gap: 6, marginTop: 2 }}>
                    {p.isActive && <span className={s.activeBadge}>Active</span>}
                    {p.status === "archived" && <span className={s.archivedBadge}>Archived</span>}
                  </div>
                </div>
              </div>

              <div className={s.progressWrap} style={{ maxWidth: "none" }}>
                <div className={s.progressTrack} role="progressbar" aria-valuenow={p.completionPercentage} aria-valuemin={0} aria-valuemax={100}>
                  <div className={s.progressFill} style={{ width: `${p.completionPercentage}%` }} />
                </div>
                <span className={s.progressPct}>{p.completionPercentage}%</span>
              </div>

              <div className={s.countsRow}>
                <span className={s.countChip}>{p.counts?.resumes ?? 0} Resumes</span>
                <span className={s.countChip}>{p.counts?.coverLetters ?? 0} Letters</span>
                <span className={s.countChip}>{p.counts?.portfolios ?? 0} Portfolios</span>
                <span className={s.countChip}>{p.counts?.savedJobs ?? 0} Saved</span>
                <span className={s.countChip}>{p.counts?.applications ?? 0} Apps</span>
              </div>

              <div className={s.cardDates}>
                Created {fmtDate(p.createdAt)} · Updated {fmtDate(p.updatedAt)}
              </div>

              <div className={s.cardFooter}>
                {p.status === "archived" ? (
                  <>
                    <button type="button" className={s.headerBtn} style={{ flex: 1 }} onClick={() => void patchAction(p.id, { action: "restore" })}>
                      <RotateCcw size={14} aria-hidden="true" /> Restore Profile
                    </button>
                    <button type="button" className={s.iconBtn} aria-label="Permanently delete profile" onClick={() => setModal({ type: "delete", profile: p })}>
                      <Trash2 size={15} color="#dc2626" aria-hidden="true" />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className={p.isActive ? s.primaryBtn : s.headerBtn}
                      style={{ flex: 1 }}
                      onClick={() => void (p.isActive ? router.push("/candidate/profile") : patchAction(p.id, { action: "activate" }, "/candidate/dashboard"))}
                    >
                      {p.isActive ? "Open Profile" : "Switch Profile"}
                    </button>
                    <div className={s.cardMenuWrap} data-menu={p.id}>
                      <button
                        type="button"
                        className={s.iconBtn}
                        aria-label={`Actions for ${p.profileName}`}
                        aria-expanded={openMenuId === p.id}
                        onClick={() => setOpenMenuId(openMenuId === p.id ? "" : p.id)}
                      >
                        <MoreVertical size={16} aria-hidden="true" />
                      </button>
                      {openMenuId === p.id && (
                        <div className={s.cardMenu} role="menu">
                          <button type="button" role="menuitem" className={s.dropLink} onClick={() => { setOpenMenuId(""); void (p.isActive ? router.push("/candidate/profile") : patchAction(p.id, { action: "activate" }, "/candidate/profile")); }}>
                            <Pencil size={14} aria-hidden="true" /> Edit Profile
                          </button>
                          <button type="button" role="menuitem" className={s.dropLink} onClick={() => { setOpenMenuId(""); setModal({ type: "rename", profile: p }); }}>
                            <Pencil size={14} aria-hidden="true" /> Rename Profile
                          </button>
                          <button type="button" role="menuitem" className={s.dropLink} onClick={() => void duplicateProfile(p)}>
                            <Copy size={14} aria-hidden="true" /> Duplicate Profile
                          </button>
                          <button type="button" role="menuitem" className={s.dropLink} onClick={() => { setOpenMenuId(""); setModal({ type: "versions", profile: p }); }}>
                            <History size={14} aria-hidden="true" /> Version History
                          </button>
                          <a href={`/api/profiles/${encodeURIComponent(p.id)}?export=1`} role="menuitem" className={s.dropLink} onClick={() => setOpenMenuId("")}>
                            <Download size={14} aria-hidden="true" /> Export Profile
                          </a>
                          <button type="button" role="menuitem" className={s.dropLink} onClick={() => { setOpenMenuId(""); setModal({ type: "reset", profile: p }); }}>
                            <RotateCcw size={14} aria-hidden="true" /> Reset &amp; Recreate
                          </button>
                          <div className={s.dropDivider} />
                          <button type="button" role="menuitem" className={s.dropLink} onClick={() => void patchAction(p.id, { action: "archive" })}>
                            <Archive size={14} aria-hidden="true" /> Archive Profile
                          </button>
                          <button type="button" role="menuitem" className={s.dropLink} style={{ color: "#dc2626" }} onClick={() => { setOpenMenuId(""); setModal({ type: "delete", profile: p }); }}>
                            <Trash2 size={14} aria-hidden="true" /> Permanently Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </article>
          ))}

          {filter !== "archived" && (
            <button type="button" className={s.createCard} onClick={() => setModal({ type: "create" })}>
              <Plus size={28} aria-hidden="true" />
              <strong style={{ fontSize: 15 }}>Create New Profile</strong>
              <small>Start fresh or duplicate an existing profile</small>
            </button>
          )}
        </section>
      )}

      {modal?.type === "create" && (
        <CreateProfileModal
          profiles={profiles}
          onClose={() => setModal(null)}
          onCreated={async () => {
            setModal(null);
            window.dispatchEvent(new Event("careersphere-user-data-ready"));
            await loadProfiles();
          }}
        />
      )}
      {modal?.type === "rename" && (
        <RenameProfileModal
          profile={modal.profile}
          onClose={() => setModal(null)}
          onSaved={async () => { setModal(null); await loadProfiles(); }}
        />
      )}
      {modal?.type === "reset" && (
        <ResetProfileModal
          profile={modal.profile}
          onClose={() => setModal(null)}
          onReset={async () => {
            setModal(null);
            window.dispatchEvent(new Event("careersphere-user-data-ready"));
            router.push("/candidate/profile");
          }}
        />
      )}
      {modal?.type === "delete" && (
        <DeleteProfileModal
          profile={modal.profile}
          onClose={() => setModal(null)}
          onDeleted={async () => { setModal(null); await loadProfiles(); }}
        />
      )}
      {modal?.type === "versions" && (
        <VersionHistoryModal
          profile={modal.profile}
          onClose={() => setModal(null)}
          onRestored={async () => {
            window.dispatchEvent(new Event("careersphere-user-data-ready"));
            await loadProfiles();
          }}
        />
      )}
    </div>
  );
}
