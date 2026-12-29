"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { memberRequest } from "@/app/components/ai/memberRequest";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  BriefcaseBusiness,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Heart,
  LayoutGrid,
  List,
  Mail,
  MoreHorizontal,
  Pencil,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { getProfileData } from "@/lib/profileManager";
import { getApplications } from "@/lib/storage";
import { getResumeTemplateMeta } from "@/data/resumeTemplates";
import { getPortfolioTemplateMeta } from "@/data/portfolioTemplates";
import { getSampleProfile } from "@/data/templateSamples";
import { downloadPortfolioHtml } from "@/lib/portfolioExport";
import {
  deleteResumeVersion,
  duplicateResumeVersion,
  listResumes,
  updateResumeVersion,
} from "@/services/resumeService";
import {
  deleteCoverLetter,
  duplicateCoverLetter,
  listCoverLetters,
  updateCoverLetter,
} from "@/services/coverLetterService";
import {
  deletePortfolioVersion,
  duplicatePortfolioVersion,
  getPortfolioCollection,
  getShareablePortfolioUrl,
  updatePortfolioVersion,
} from "@/services/portfolioService";
import {
  listWishlist,
  removeFromWishlist,
  WISHLIST_UPDATED_EVENT,
} from "@/services/wishlistService";
import WishlistHeartButton from "@/app/components/wishlist/WishlistHeartButton";
import DeferredPreview from "@/app/components/resume/DeferredPreview";
import CoverLetterSheet from "@/app/focus/CoverLetterSheet";
import PortfolioPreview from "@/app/components/portfolio/PortfolioPreview";
import DownloadPdf from "@/app/focus/DownloadPdf";
import { NEUTRAL_PORTFOLIO_PREVIEW_PROFILE } from "@/data/portfolioPreviewSample";
import styles from "./DocumentsLibrary.module.css";

const VIEW_PREF_KEY = "careersphere-library-view";

const TABS = [
  { id: "all", label: "All Items" },
  { id: "resumes", label: "Resumes" },
  { id: "cover-letters", label: "Cover Letters" },
  { id: "portfolios", label: "Portfolios" },
  { id: "saved-jobs", label: "Saved Jobs" },
  { id: "wishlist", label: "Wishlist" },
];

const SORT_OPTIONS = [
  { id: "recent-updated", label: "Recently updated" },
  { id: "recent-created", label: "Recently created" },
  { id: "oldest", label: "Oldest first" },
  { id: "name-asc", label: "Name A–Z" },
  { id: "name-desc", label: "Name Z–A" },
];

function formatDate(iso) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

export default function DocumentsLibraryClient() {
  const { currentUser } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [letters, setLetters] = useState([]);
  const [portfolios, setPortfolios] = useState([]);
  const [savedJobs, setSavedJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [wishlist, setWishlist] = useState([]);

  const [activeTab, setActiveTab] = useState("all");
  const [subFilter, setSubFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("recent-updated");
  const [viewMode, setViewMode] = useState("grid");

  const [openMenuKey, setOpenMenuKey] = useState(null);
  const [renamingKey, setRenamingKey] = useState(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [previewItem, setPreviewItem] = useState(null);

  const loadLocalStores = useCallback(() => {
    setProfile(getProfileData());
    setResumes(listResumes());
    setLetters(listCoverLetters());
    setPortfolios(getPortfolioCollection().portfolios || []);
    setApplications(getApplications());
    setWishlist(listWishlist());
  }, []);

  const fetchSavedJobs = useCallback(async () => {
    try {
      const [res,tracker]=await Promise.all([
        memberRequest("/api/jobs/saved"),
        memberRequest("/api/jobs/applications"),
      ]);
      if(tracker.ok){
        const {applications=[]}=await tracker.json();
        setApplications([...applications,...getApplications().filter(item=>!applications.some(a=>a.jobId===item.jobId))]);
      }
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.jobs)) setSavedJobs(data.jobs);
    } catch {
      // keep previous state on transient network failure
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const savedPref = window.localStorage.getItem(VIEW_PREF_KEY);
        if (!cancelled && (savedPref === "list" || savedPref === "grid")) {
          setViewMode(savedPref);
        }
      } catch {
        // ignore storage errors
      }
      loadLocalStores();
      await fetchSavedJobs();
      if (!cancelled) setLoading(false);
    })();

    const onSync = () => {loadLocalStores();void fetchSavedJobs();};
    window.addEventListener(WISHLIST_UPDATED_EVENT, onSync);
    window.addEventListener("careersphere-user-data-ready", onSync);
    window.addEventListener("careersphere-profile-updated", onSync);
    window.addEventListener("storage", onSync);
    return () => {
      cancelled = true;
      window.removeEventListener(WISHLIST_UPDATED_EVENT, onSync);
      window.removeEventListener("careersphere-user-data-ready", onSync);
      window.removeEventListener("careersphere-profile-updated", onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [fetchSavedJobs, loadLocalStores]);

  useEffect(() => {
    function onPointer(e) {
      if (!e.target.closest("[data-lib-menu]")) setOpenMenuKey(null);
    }
    function onKey(e) {
      if (e.key === "Escape") {
        setOpenMenuKey(null);
        setPreviewItem(null);
      }
    }
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  function setDisplayMode(next) {
    setViewMode(next);
    try {
      window.localStorage.setItem(VIEW_PREF_KEY, next);
    } catch {
      // ignore
    }
  }

  const resumeDocs = useMemo(
    () => resumes.filter((d) => (d.kind || d.documentType || "resume").toLowerCase() !== "cv"),
    [resumes]
  );
  const cvDocs = useMemo(
    () => resumes.filter((d) => (d.kind || d.documentType || "").toLowerCase() === "cv"),
    [resumes]
  );

  const wishlistSet = useMemo(
    () => new Set(wishlist.map((w) => `${w.itemType}:${w.itemId}`)),
    [wishlist]
  );
  const isFav = useCallback(
    (type, id) => wishlistSet.has(`${type}:${id}`),
    [wishlistSet]
  );

  const appliedJobIds = useMemo(
    () => new Set(applications.filter(a=>a.appliedAt).map((a) => String(a.jobId || ""))),
    [applications]
  );

  // Build unified items list
  const unifiedItems = useMemo(() => {
    const items = [];

    for (const r of resumeDocs) {
      const tpl = getResumeTemplateMeta(r.selectedTemplate);
      items.push({
        key: `resume:${r.id}`,
        itemType: "resume",
        id: r.id,
        title: r.title || "Untitled Resume",
        subtitle: tpl.name,
        updatedAt: r.updatedAt || r.createdAt || "",
        createdAt: r.createdAt || r.updatedAt || "",
        status: r.status || "Draft",
        raw: r,
        searchBlob: `${r.title} ${tpl.name} ${r.customization?.targetRole || ""}`.toLowerCase(),
      });
    }

    for (const c of cvDocs) {
      const tpl = getResumeTemplateMeta(c.selectedTemplate);
      items.push({
        key: `cv:${c.id}`,
        itemType: "cv",
        id: c.id,
        title: c.title || "Untitled CV",
        subtitle: tpl.name,
        updatedAt: c.updatedAt || c.createdAt || "",
        createdAt: c.createdAt || c.updatedAt || "",
        status: c.status || "Draft",
        raw: c,
        searchBlob: `${c.title} ${tpl.name}`.toLowerCase(),
      });
    }

    for (const l of letters) {
      items.push({
        key: `cover-letter:${l.id}`,
        itemType: "cover-letter",
        id: l.id,
        title: l.title || "Untitled Cover Letter",
        subtitle: [l.jobTitle, l.companyName].filter(Boolean).join(" · ") || "General application",
        updatedAt: l.updatedAt || l.createdAt || "",
        createdAt: l.createdAt || l.updatedAt || "",
        status: l.opening || l.body ? "Draft" : "Empty",
        raw: l,
        searchBlob: `${l.title} ${l.jobTitle || ""} ${l.companyName || ""}`.toLowerCase(),
      });
    }

    for (const p of portfolios) {
      const tpl = getPortfolioTemplateMeta(p.selectedTemplate);
      items.push({
        key: `portfolio:${p.id}`,
        itemType: "portfolio",
        id: p.id,
        title: p.title || "Untitled Portfolio",
        subtitle: tpl.name,
        updatedAt: p.updatedAt || p.createdAt || "",
        createdAt: p.createdAt || p.updatedAt || "",
        status: p.publicSlug ? "Published" : "Draft",
        raw: p,
        searchBlob: `${p.title} ${tpl.name}`.toLowerCase(),
      });
    }

    for (const j of savedJobs) {
      items.push({
        key: `job:${j.id}`,
        itemType: "job",
        id: j.id,
        title: j.title || "Job Opening",
        subtitle: [j.company, j.location].filter(Boolean).join(" · "),
        updatedAt: j.createdAt || j.postedAt || "",
        createdAt: j.createdAt || j.postedAt || "",
        status: j.expired ? "Unavailable" : appliedJobIds.has(String(j.id)) ? "Applied" : "Saved",
        raw: j,
        searchBlob: `${j.title} ${j.company || ""} ${j.location || ""}`.toLowerCase(),
      });
    }

    return items;
  }, [resumeDocs, cvDocs, letters, portfolios, savedJobs, appliedJobIds]);

  const wishlistItems = useMemo(() => {
    const byKey = new Map(unifiedItems.map((i) => [i.key, i]));
    const saved=unifiedItems.filter(i=>i.itemType==="job");
    return [...saved,...wishlist.filter(w=>w.itemType!=="job").map((w) => {
      const existing = byKey.get(`${w.itemType}:${w.itemId}`);
      if (existing) return existing;
      if (w.itemType === "template") {
        const isPf = w.meta?.kind === "portfolio";
        const tpl = isPf ? getPortfolioTemplateMeta(w.itemId) : getResumeTemplateMeta(w.itemId);
        return {
          key: `template:${w.itemId}`,
          itemType: "template",
          id: w.itemId,
          title: w.title || tpl.name,
          subtitle: isPf ? "Portfolio Template" : "Resume Template",
          updatedAt: w.createdAt || "",
          createdAt: w.createdAt || "",
          status: "Template",
          raw: { ...tpl, kind: isPf ? "portfolio" : "resume" },
          searchBlob: `${w.title || tpl.name} template`.toLowerCase(),
        };
      }
      return {
        key: `${w.itemType}:${w.itemId}`,
        itemType: w.itemType,
        id: w.itemId,
        title: w.title || "Saved Item",
        subtitle: w.subtitle || "",
        updatedAt: w.createdAt || "",
        createdAt: w.createdAt || "",
        status: "Saved",
        raw: w.meta || {},
        searchBlob: `${w.title || ""} ${w.subtitle || ""}`.toLowerCase(),
      };
    })];
  }, [unifiedItems, wishlist]);

  const counts = useMemo(
    () => ({
      all: unifiedItems.length,
      resumes: resumeDocs.length,
      cvs: cvDocs.length,
      "cover-letters": letters.length,
      portfolios: portfolios.length,
      "saved-jobs": savedJobs.length,
      wishlist: wishlistItems.length,
    }),
    [unifiedItems.length, resumeDocs.length, cvDocs.length, letters.length, portfolios.length, savedJobs.length, wishlistItems.length]
  );

  const subFilterOptions = useMemo(() => {
    if (activeTab === "resumes" || activeTab === "cvs" || activeTab === "cover-letters") {
      return [
        { id: "all", label: "All" },
        { id: "draft", label: "Draft" },
        { id: "favourites", label: "Favourites" },
      ];
    }
    if (activeTab === "portfolios") {
      return [
        { id: "all", label: "All" },
        { id: "draft", label: "Draft" },
        { id: "published", label: "Published" },
      ];
    }
    if (activeTab === "saved-jobs") {
      return [
        { id: "all", label: "All saved jobs" },
        { id: "favourites", label: "Favourites" },
        { id: "applied", label: "Applied" },
      ];
    }
    if (activeTab === "wishlist") {
      return [
        { id: "all", label: "All" },
        { id: "resume", label: "Resumes" },
        { id: "cv", label: "CVs" },
        { id: "cover-letter", label: "Cover Letters" },
        { id: "portfolio", label: "Portfolios" },
        { id: "template", label: "Templates" },
        { id: "job", label: "Jobs" },
      ];
    }
    return [];
  }, [activeTab]);

  const visibleItems = useMemo(() => {
    let source = unifiedItems;
    if (activeTab === "resumes") source = unifiedItems.filter((i) => i.itemType === "resume" || i.itemType === "cv");
    else if (activeTab === "cvs") source = unifiedItems.filter((i) => i.itemType === "cv");
    else if (activeTab === "cover-letters") source = unifiedItems.filter((i) => i.itemType === "cover-letter");
    else if (activeTab === "portfolios") source = unifiedItems.filter((i) => i.itemType === "portfolio");
    else if (activeTab === "saved-jobs") source = unifiedItems.filter((i) => i.itemType === "job");
    else if (activeTab === "wishlist") source = wishlistItems;

    if (subFilter !== "all") {
      if (activeTab === "wishlist") {
        source = source.filter((i) => i.itemType === subFilter);
      } else if (subFilter === "favourites") {
        source = source.filter((i) => isFav(i.itemType, i.id));
      } else if (subFilter === "published") {
        source = source.filter((i) => i.status === "Published");
      } else if (subFilter === "draft") {
        source = source.filter((i) => i.status === "Draft");
      } else if (subFilter === "applied") {
        source = source.filter((i) => i.status === "Applied");
      }
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      source = source.filter((i) => i.searchBlob.includes(q));
    }

    const sorted = [...source];
    sorted.sort((a, b) => {
      if (sortBy === "name-asc") return a.title.localeCompare(b.title);
      if (sortBy === "name-desc") return b.title.localeCompare(a.title);
      if (sortBy === "oldest") return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
      if (sortBy === "recent-created") return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      return new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0);
    });
    return sorted;
  }, [activeTab, subFilter, searchQuery, sortBy, unifiedItems, wishlistItems, isFav]);

  // Actions
  function commitRename(item) {
    const trimmed = renameDraft.trim();
    if (!trimmed) {
      setRenamingKey(null);
      return;
    }
    if (item.itemType === "resume" || item.itemType === "cv") {
      updateResumeVersion(item.id, { title: trimmed });
    } else if (item.itemType === "cover-letter") {
      updateCoverLetter(item.id, { title: trimmed });
    } else if (item.itemType === "portfolio") {
      updatePortfolioVersion(item.id, {
        title: trimmed,
        customizations: { ...(item.raw.customizations || {}), title: trimmed },
      });
    }
    loadLocalStores();
    setRenamingKey(null);
    toast?.success?.("Renamed successfully.");
  }

  function handleDuplicate(item) {
    if (item.itemType === "resume" || item.itemType === "cv") duplicateResumeVersion(item.id);
    else if (item.itemType === "cover-letter") duplicateCoverLetter(item.id);
    else if (item.itemType === "portfolio") duplicatePortfolioVersion(item.id);
    loadLocalStores();
    setOpenMenuKey(null);
    toast?.success?.("Duplicated successfully.");
  }

  async function handleDelete(item) {
    if (!window.confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
    if (item.itemType === "resume" || item.itemType === "cv") deleteResumeVersion(item.id);
    else if (item.itemType === "cover-letter") deleteCoverLetter(item.id);
    else if (item.itemType === "portfolio") {
      if (item.raw.publicSlug) {
        await fetch("/api/portfolio", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: item.id }),
        }).catch(() => null);
      }
      deletePortfolioVersion(item.id);
    }
    await removeFromWishlist(item.itemType, item.id).catch(() => null);
    loadLocalStores();
    setOpenMenuKey(null);
    toast?.success?.("Deleted.");
  }

  async function handleRemoveSavedJob(jobId) {
    try {
      const res = await fetch(`/api/jobs/saved?jobId=${encodeURIComponent(jobId)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Unable to remove saved job.");
      setSavedJobs((prev) => prev.filter((j) => String(j.id) !== String(jobId)));
      toast?.success?.("Removed from Saved Jobs.");
    } catch (err) {
      toast?.error?.(err?.message || "Could not remove saved job.");
    }
  }

  async function handlePublishToggle(item) {
    const isPub = Boolean(item.raw.publicSlug);
    try {
      const res = await fetch("/api/portfolio", {
        method: isPub ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, photo: "" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || "Action failed.");
      updatePortfolioVersion(item.id, {
        publicSlug: isPub ? "" : data.slug,
        publishedAt: isPub ? null : data.publishedAt,
      });
      loadLocalStores();
      toast?.success?.(isPub ? "Portfolio unpublished." : "Portfolio published.");
    } catch (err) {
      toast?.error?.(err?.message || "Unable to update portfolio status.");
    }
    setOpenMenuKey(null);
  }

  function renderEmptyState() {
    const map = {
      resumes: {
        title: "No saved resumes yet",
        text: "Create your first Resume.",
        href: "/candidate/resume",
        cta: "Create Resume",
      },
      cvs: {
        title: "No saved CVs yet",
        text: "Create your first CV.",
        href: "/candidate/cv",
        cta: "Create CV",
      },
      "cover-letters": {
        title: "No saved cover letters yet",
        text: "Write your first Cover Letter.",
        href: "/candidate/cover-letters",
        cta: "Create Cover Letter",
      },
      portfolios: {
        title: "No portfolios yet",
        text: "Create your professional website.",
        href: "/candidate/portfolio",
        cta: "Create Portfolio",
      },
      "saved-jobs": {
        title: "No saved jobs yet",
        text: "Explore Jobs and save opportunities you are interested in.",
        href: "/candidate/jobs",
        cta: "Explore Jobs",
      },
      wishlist: {
        title: "Your wishlist is empty",
        text: "Tap the heart icon on any supported item to save it here.",
        href: "/templates",
        cta: "Browse Templates",
      },
    };
    const cfg = map[activeTab] || {
      title: "Your library is empty",
      text: "Create a resume, cover letter, portfolio, or save a job to see it here.",
      href: "/candidate/resume",
      cta: "Create Resume",
    };
    return (
      <section className={styles.emptyState}>
        <h2>{cfg.title}</h2>
        <p>{cfg.text}</p>
        <Link href={cfg.href} className={styles.btnPrimary}>
          {cfg.cta}
        </Link>
      </section>
    );
  }

  function getEditHref(item) {
    if (item.itemType === "resume") return `/candidate/resume?id=${encodeURIComponent(item.id)}`;
    if (item.itemType === "cv") return `/candidate/cv?id=${encodeURIComponent(item.id)}`;
    if (item.itemType === "cover-letter") return `/candidate/cover-letters?id=${encodeURIComponent(item.id)}`;
    if (item.itemType === "portfolio") return `/candidate/portfolio?id=${encodeURIComponent(item.id)}`;
    if (item.itemType === "template") {
      return item.raw.kind === "portfolio"
        ? `/candidate/portfolio?template=${encodeURIComponent(item.id)}`
        : `/candidate/resume?template=${encodeURIComponent(item.id)}`;
    }
    return `/candidate/jobs/${encodeURIComponent(item.id)}`;
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerCopy}>
          <h1>Saved Documents</h1>
          <p>All your career documents, portfolios, and saved opportunities in one place.</p>
        </div>
      </header>

      {applications.some(item=>item.resumeFile)&&<details>
        <summary>Application uploads</summary>
        {applications.filter(item=>item.resumeFile).map(item=><p key={item.id}>
          <a href={"/api/jobs/applications/"+encodeURIComponent(item.id)+"/resume"}>Download resume · {item.jobTitle} · {item.company}</a>
        </p>)}
      </details>}
      <div className={styles.tabsBar} role="tablist" aria-label="Saved Documents categories">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            className={styles.tabBtn}
            aria-selected={activeTab === tab.id}
            onClick={() => {
              setActiveTab(tab.id);
              setSubFilter("all");
            }}
          >
            <span>{tab.label}</span>
            <span className={styles.tabCount}>{counts[tab.id] ?? 0}</span>
          </button>
        ))}
      </div>

      <div className={styles.toolbar}>
        <div className={styles.searchWrap}>
          <Search size={16} className={styles.searchIcon} aria-hidden="true" />
          <input
            type="search"
            className={styles.searchInput}
            placeholder="Search documents, templates, jobs, companies..."
            aria-label="Search saved items"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className={styles.toolbarRight}>
          <select
            className={styles.sortSelect}
            aria-label="Sort by"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>

          <div className={styles.viewToggle} role="group" aria-label="Display mode">
            <button
              type="button"
              className={`${styles.viewBtn} ${viewMode === "grid" ? styles.viewBtnActive : ""}`}
              aria-label="Grid view"
              aria-pressed={viewMode === "grid"}
              onClick={() => setDisplayMode("grid")}
            >
              <LayoutGrid size={16} />
            </button>
            <button
              type="button"
              className={`${styles.viewBtn} ${viewMode === "list" ? styles.viewBtnActive : ""}`}
              aria-label="List view"
              aria-pressed={viewMode === "list"}
              onClick={() => setDisplayMode("list")}
            >
              <List size={16} />
            </button>
          </div>
        </div>
      </div>

      {subFilterOptions.length > 0 && (
        <div className={styles.subFilters} role="group" aria-label="Category filters">
          {subFilterOptions.map((f) => (
            <button
              key={f.id}
              type="button"
              className={styles.filterChip}
              aria-pressed={subFilter === f.id}
              onClick={() => setSubFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className={styles.grid} aria-busy="true">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className={styles.skeletonCard} />
          ))}
        </div>
      ) : visibleItems.length === 0 ? (
        renderEmptyState()
      ) : viewMode === "list" ? (
        <div className={styles.list}>
          {visibleItems.map((item) => {
            const updated = formatDate(item.updatedAt);
            return (
              <div key={item.key} className={styles.listRow}>
                <div className={styles.listRowLeft}>
                  <span className={styles.listIcon}>
                    {item.itemType === "job" ? (
                      <BriefcaseBusiness size={17} />
                    ) : item.itemType === "portfolio" ? (
                      <Globe size={17} />
                    ) : item.itemType === "cover-letter" ? (
                      <Mail size={17} />
                    ) : item.itemType === "template" ? (
                      <Sparkles size={17} />
                    ) : (
                      <FileText size={17} />
                    )}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div className={styles.cardTitle}>{item.title}</div>
                    <div className={styles.cardMeta}>
                      {item.subtitle}
                      {updated ? ` · ${updated}` : ""}
                    </div>
                  </div>
                </div>

                <div className={styles.listActions}>
                  <span
                    className={`${styles.statusBadge} ${
                      item.status === "Published"
                        ? styles.statusPublished
                        : item.status === "Unavailable"
                          ? styles.statusExpired
                          : ""
                    }`}
                  >
                    {item.status}
                  </span>

                  {item.itemType==="job"?<button type="button" className={styles.iconBtn} aria-label="Remove from Wishlist" onClick={()=>handleRemoveSavedJob(item.id)}><Heart size={17} fill="currentColor" /></button>:<WishlistHeartButton
                    itemType={item.itemType}
                    itemId={item.id}
                    title={item.title}
                    subtitle={item.subtitle}
                    meta={item.itemType === "template" ? { kind: item.raw.kind } : {}}
                  />}

                  {item.itemType === "job" ? (
                    <>
                      <Link href={`/candidate/jobs/${encodeURIComponent(item.id)}`} className={styles.btnSecondary}>
                        View Job
                      </Link>
                      {!item.raw.expired && (
                        <Link
                          href={`/candidate/jobs/${encodeURIComponent(item.id)}/apply`}
                          className={styles.btnPrimary}
                        >
                          Apply
                        </Link>
                      )}
                      <button
                        type="button"
                        className={styles.iconBtn}
                        aria-label="Remove from Saved Jobs"
                        onClick={() => handleRemoveSavedJob(item.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </>
                  ) : item.itemType === "template" ? (
                    <>
                      <button
                        type="button"
                        className={styles.btnSecondary}
                        onClick={() => setPreviewItem(item)}
                      >
                        Preview
                      </button>
                      <Link href={getEditHref(item)} className={styles.btnPrimary}>
                        Use Template
                      </Link>
                    </>
                  ) : (
                    <>
                      <Link href={getEditHref(item)} className={styles.btnSecondary}>
                        Edit
                      </Link>
                      <button
                        type="button"
                        className={styles.btnSecondary}
                        onClick={() => setPreviewItem(item)}
                      >
                        Preview
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className={styles.grid}>
          {visibleItems.map((item) => {
            if (item.itemType === "job") {
              const j = item.raw;
              return (
                <article key={item.key} className={styles.jobCard}>
                  <div className={styles.jobHeader}>
                    <div className={styles.jobIdentity}>
                      {j.companyLogo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={j.companyLogo} alt="" className={styles.jobLogo} />
                      ) : (
                        <span className={styles.jobLogoFallback}>
                          {(j.company || "J").slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <div style={{ minWidth: 0 }}>
                        <h2 className={styles.cardTitle}>{item.title}</h2>
                        <p className={styles.cardMeta}>{j.company || "Employer"}</p>
                      </div>
                    </div>
                    <button type="button" className={styles.iconBtn} aria-label="Remove from Wishlist" onClick={()=>handleRemoveSavedJob(item.id)}><Heart size={17} fill="currentColor" /></button>
                  </div>

                  <div className={styles.jobDetails}>
                    {j.location && <span className={styles.jobTag}>{j.location}</span>}
                    {j.workMode && <span className={styles.jobTag}>{j.workMode}</span>}
                    {j.employmentType && <span className={styles.jobTag}>{j.employmentType}</span>}
                    {j.salary && j.salary !== "Salary not specified" && (
                      <span className={styles.jobTag}>{j.salary}</span>
                    )}
                    {j.sourceName && <span className={styles.jobTag}>{j.sourceName}</span>}
                  </div>

                  <div className={styles.cardFooterRow}>
                    <span className={styles.cardDate}>
                      {j.createdAt ? `Saved ${formatDate(j.createdAt)}` : ""}
                    </span>
                    <span
                      className={`${styles.statusBadge} ${
                        j.expired ? styles.statusExpired : ""
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <div className={styles.cardActions}>
                    <Link
                      href={`/candidate/jobs/${encodeURIComponent(item.id)}`}
                      className={styles.btnSecondary}
                    >
                      View Job
                    </Link>
                    {!j.expired && (
                      <Link
                        href={`/candidate/jobs/${encodeURIComponent(item.id)}/apply`}
                        className={styles.btnPrimary}
                      >
                        Apply
                      </Link>
                    )}
                    <button
                      type="button"
                      className={styles.iconBtn}
                      title="Remove from Saved Jobs"
                      aria-label={`Remove ${item.title} from Saved Jobs`}
                      onClick={() => handleRemoveSavedJob(item.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </article>
              );
            }

            const isRenaming = renamingKey === item.key;
            const isPortfolio = item.itemType === "portfolio";
            const isTemplate = item.itemType === "template";
            const updated = formatDate(item.updatedAt);

            return (
              <article key={item.key} className={styles.card}>
                <div
                  className={styles.thumbBox}
                  role="button"
                  tabIndex={0}
                  aria-label={`Preview ${item.title}`}
                  onClick={() => setPreviewItem(item)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setPreviewItem(item);
                    }
                  }}
                >
                  <span className={styles.typeBadge}>
                    {item.itemType === "cv"
                      ? "CV"
                      : item.itemType === "cover-letter"
                        ? "Cover Letter"
                        : item.itemType === "portfolio"
                          ? "Portfolio"
                          : item.itemType === "template"
                            ? "Template"
                            : "Resume"}
                  </span>

                  <WishlistHeartButton
                    overlay
                    itemType={item.itemType}
                    itemId={item.id}
                    title={item.title}
                    subtitle={item.subtitle}
                    meta={isTemplate ? { kind: item.raw.kind } : {}}
                  />

                  {isPortfolio || (isTemplate && item.raw.kind === "portfolio") ? (
                    <div className={styles.thumbPortfolio} aria-hidden="true">
                      <PortfolioPreview
                        profile={profile || NEUTRAL_PORTFOLIO_PREVIEW_PROFILE}
                        template={isTemplate ? item.id : item.raw.selectedTemplate}
                        customizations={item.raw.customizations || {}}
                        isMiniature
                      />
                    </div>
                  ) : item.itemType === "cover-letter" ? (
                    <div className={styles.thumbPaper} aria-hidden="true">
                      <CoverLetterSheet
                        letter={item.raw}
                        profile={profile}
                        todayStr={formatDate(new Date().toISOString())}
                      />
                    </div>
                  ) : (
                    <div className={styles.thumbPaper} aria-hidden="true">
                      <DeferredPreview
                        data={isTemplate ? getSampleProfile(item.raw.sampleKey) : item.raw.snapshot || profile || {}}
                        template={isTemplate ? item.id : item.raw.selectedTemplate || "classic-professional"}
                        customization={item.raw.customization || {}}
                        isThumbnail
                      />
                    </div>
                  )}
                </div>

                <div className={styles.cardBody}>
                  {isRenaming ? (
                    <form
                      className={styles.renameRow}
                      onSubmit={(e) => {
                        e.preventDefault();
                        commitRename(item);
                      }}
                    >
                      <input
                        className={styles.renameInput}
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        autoFocus
                        aria-label="Item name"
                      />
                      <button type="submit" className={styles.iconBtn} aria-label="Save name">
                        <Check size={14} />
                      </button>
                    </form>
                  ) : (
                    <h2 className={styles.cardTitle}>{item.title}</h2>
                  )}

                  <p className={styles.cardMeta}>{item.subtitle}</p>

                  <div className={styles.cardFooterRow}>
                    <span className={styles.cardDate}>{updated ? `Updated ${updated}` : ""}</span>
                    <span
                      className={`${styles.statusBadge} ${
                        item.status === "Published" ? styles.statusPublished : ""
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <div className={styles.cardActions}>
                    {isTemplate ? (
                      <>
                        <button
                          type="button"
                          className={styles.btnSecondary}
                          onClick={() => setPreviewItem(item)}
                        >
                          <Eye size={13} /> Preview
                        </button>
                        <Link href={getEditHref(item)} className={styles.btnPrimary}>
                          Use Template
                        </Link>
                      </>
                    ) : (
                      <>
                        <Link href={getEditHref(item)} className={styles.btnSecondary}>
                          <Pencil size={13} /> Edit
                        </Link>

                        {isPortfolio ? (
                          <button
                            type="button"
                            className={styles.btnSecondary}
                            onClick={() => downloadPortfolioHtml(item.raw, profile)}
                          >
                            <Download size={13} /> HTML
                          </button>
                        ) : (
                          <DownloadPdf
                            doc={item.raw}
                            type={
                              item.itemType === "cover-letter"
                                ? "cover-letter"
                                : item.itemType === "cv"
                                  ? "cv"
                                  : "resume"
                            }
                            candidateName={profile?.personalInfo?.fullName || currentUser?.name || ""}
                            label="PDF"
                            className={styles.btnSecondary}
                          />
                        )}

                        <div className={styles.menuWrap} data-lib-menu>
                          <button
                            type="button"
                            className={styles.iconBtn}
                            aria-label={`More options for ${item.title}`}
                            aria-expanded={openMenuKey === item.key}
                            onClick={() =>
                              setOpenMenuKey((prev) => (prev === item.key ? null : item.key))
                            }
                          >
                            <MoreHorizontal size={15} />
                          </button>

                          {openMenuKey === item.key && (
                            <div className={styles.menuDropdown} role="menu">
                              <button
                                type="button"
                                role="menuitem"
                                className={styles.menuItem}
                                onClick={() => {
                                  setPreviewItem(item);
                                  setOpenMenuKey(null);
                                }}
                              >
                                <Eye size={14} /> Preview
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                className={styles.menuItem}
                                onClick={() => {
                                  setRenamingKey(item.key);
                                  setRenameDraft(item.title);
                                  setOpenMenuKey(null);
                                }}
                              >
                                <Pencil size={14} /> Rename
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                className={styles.menuItem}
                                onClick={() => handleDuplicate(item)}
                              >
                                <Copy size={14} /> Duplicate
                              </button>
                              {isPortfolio && (
                                <>
                                  {item.raw.publicSlug ? (
                                    <>
                                      <a
                                        href={getShareablePortfolioUrl({ slug: item.raw.publicSlug }, window.location.origin)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        role="menuitem"
                                        className={styles.menuItem}
                                        onClick={() => setOpenMenuKey(null)}
                                      >
                                        <ExternalLink size={14} /> View Live
                                      </a>
                                      <button
                                        type="button"
                                        role="menuitem"
                                        className={styles.menuItem}
                                        onClick={() => {
                                          navigator.clipboard?.writeText(`${window.location.origin}/p/${item.raw.publicSlug}`);
                                          toast?.success?.("Public link copied.");
                                          setOpenMenuKey(null);
                                        }}
                                      >
                                        <Copy size={14} /> Copy Link
                                      </button>
                                    </>
                                  ) : null}
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className={styles.menuItem}
                                    onClick={() => handlePublishToggle(item)}
                                  >
                                    <Globe size={14} /> {item.raw.publicSlug ? "Unpublish" : "Publish"}
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                role="menuitem"
                                className={`${styles.menuItem} ${styles.menuDanger}`}
                                onClick={() => handleDelete(item)}
                              >
                                <Trash2 size={14} /> Delete
                              </button>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {previewItem &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className={styles.modalBackdrop}
            role="dialog"
            aria-modal="true"
            aria-label={`Preview ${previewItem.title}`}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setPreviewItem(null);
            }}
          >
            <div className={styles.modalDialog}>
              <div className={styles.modalHeader}>
                <strong>{previewItem.title}</strong>
                <button
                  type="button"
                  className={styles.iconBtn}
                  aria-label="Close preview"
                  onClick={() => setPreviewItem(null)}
                >
                  <X size={16} />
                </button>
              </div>
              <div className={styles.modalBody}>
                {previewItem.itemType === "portfolio" ||
                (previewItem.itemType === "template" && previewItem.raw.kind === "portfolio") ? (
                  <div style={{ width: "100%", background: "#fff", borderRadius: 8, overflow: "hidden" }}>
                    <PortfolioPreview
                      profile={profile || NEUTRAL_PORTFOLIO_PREVIEW_PROFILE}
                      template={
                        previewItem.itemType === "template"
                          ? previewItem.id
                          : previewItem.raw.selectedTemplate
                      }
                      customizations={previewItem.raw.customizations || {}}
                    />
                  </div>
                ) : previewItem.itemType === "cover-letter" ? (
                  <div className={styles.modalPaper}>
                    <CoverLetterSheet
                      letter={previewItem.raw}
                      profile={profile}
                      todayStr={formatDate(new Date().toISOString())}
                    />
                  </div>
                ) : (
                  <div className={styles.modalPaper}>
                    <DeferredPreview
                      data={
                        previewItem.itemType === "template"
                          ? getSampleProfile(previewItem.raw.sampleKey)
                          : previewItem.raw.snapshot || profile || {}
                      }
                      template={
                        previewItem.itemType === "template"
                          ? previewItem.id
                          : previewItem.raw.selectedTemplate || "classic-professional"
                      }
                      customization={previewItem.raw.customization || {}}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </main>
  );
}
