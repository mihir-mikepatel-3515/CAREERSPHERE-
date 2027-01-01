"use client";

import Footer from "@/app/components/layout/Footer";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  ChevronRight,
  LayoutDashboard,
  FileText,
  BriefcaseBusiness,
  Layers,
  Mail,
  Globe,
  Settings,
  Eye,
  Pencil,
  Play,
  Plus,
  Trash2,
  PlusCircle,
} from "lucide-react";
import RoyalSelect from "@/app/components/common/RoyalSelect";
import { mergeApplications } from "@/lib/jobs/application-history.mjs";
import { completedCount } from "@/lib/jobs/completion.mjs";
import { Journey, Empty } from "./Guidance";
import { listCoverLetters } from "@/services/coverLetterService";
import { getPortfolioCollection } from "@/services/portfolioService";
import DownloadPdf from "./DownloadPdf";
import Navbar from "../components/layout/Navbar";
import DeferredPreview from "../components/resume/DeferredPreview";
import { duplicateResumeVersion, deleteResumeVersion, listResumes } from "@/services/resumeService";
import { getApplications, updateApplicationStatus } from "@/lib/storage";
import { getProfileData, getProfileCompletionDetails, getUnlockThresholds } from "@/lib/profileManager";
import { computeProfileCompletion } from "@/lib/profileProgress.mjs";
import { getCurrentMember } from "@/lib/memberAuth";
import { forPrint } from "./document.mjs";
import { useAuth } from "@/context/AuthContext";
import DashboardPhoto from "./DashboardPhoto";
import SwitchProfileDropdown from "../components/profiles/SwitchProfileDropdown";
import ActiveProfileCard from "../components/profiles/ActiveProfileCard";
import { CreateProfileModal } from "../components/profiles/ProfileModals";
import profileStyles from "../components/profiles/Profiles.module.css";
import DashboardChat, { ReviewContext } from "./DashboardChat";
import OnboardingWizard from "../components/onboarding/OnboardingWizard";
import GuidedTour from "../components/onboarding/GuidedTour";
import {
  getLoginEventId,
  hasTourBeenShownForLogin,
  markTourShownForLogin,
  persistOnboardingState,
  readOnboardingState,
  shouldAutoLaunchOnboarding,
} from "@/lib/onboardingState";
import s from "./Focus.module.css";

const navigation = [
  ["dashboard", "Dashboard", LayoutDashboard],
  ["profiles", "My Profiles", Layers],
  ["resume", "Resume Builder", FileText],
  ["cover-letters", "Cover Letters", Mail],
  ["portfolio", "Online Portfolio", Globe],
  ["jobs", "Jobs", BriefcaseBusiness],
  ["documents", "Saved Documents", Bookmark],
  ["settings", "Settings", Settings],
];

const ROUTE_LABELS = {
  dashboard: "Dashboard",
  profiles: "My Profiles",
  profile: "Master Profile",
  resume: "Resume Builder",
  cv: "Resume Builder",
  "cover-letters": "Cover Letters",
  portfolio: "Online Portfolio",
  jobs: "Jobs",
  applications: "Applications",
  documents: "Saved Documents",
  "saved-jobs": "Saved Jobs",
  "saved-searches": "Saved Searches",
  settings: "Settings",
  ats: "ATS Resume Checker",
  interview: "Interview Prep",
  "career-development": "Career Development",
  notifications: "Notifications",
  "ai-chat": "AI Assistant",
  preferences: "Job Preferences",
  apply: "Apply",
};

const NAV_HISTORY_KEY = "careersphere_nav_history_v1";

function buildBreadcrumbSegments(pathname, searchParams) {
  const parts = String(pathname || "/candidate/dashboard")
    .split("/")
    .filter(Boolean);
  const sub = parts.slice(1); // strip "candidate"
  if (!sub.length || sub[0] === "dashboard") {
    return [];
  }

  const segments = [{ label: "Dashboard", href: "/candidate/dashboard", current: false }];
  const section = sub[0];

  if (section === "resume" || section === "cv") {
    const hasId = Boolean(searchParams?.get("id"));
    const hasTemplate = Boolean(searchParams?.get("template"));
    segments.push({
      label: "Resume Builder",
      href: "/candidate/resume",
      current: !hasId && !hasTemplate,
    });
    if (hasId) {
      segments.push({ label: "Edit", href: null, current: true });
    } else if (hasTemplate) {
      segments.push({ label: "Templates", href: null, current: true });
    }
    return segments;
  }

  if (section === "cover-letters") {
    const hasId = Boolean(searchParams?.get("id"));
    segments.push({
      label: "Cover Letters",
      href: "/candidate/cover-letters",
      current: !hasId,
    });
    if (hasId) segments.push({ label: "Edit", href: null, current: true });
    return segments;
  }

  if (section === "jobs") {
    segments.push({ label: "Jobs", href: "/candidate/jobs", current: sub.length === 1 });
    if (sub[1] === "preferences") {
      segments.push({ label: "Preferences", href: null, current: true });
    } else if (sub.length >= 2) {
      segments.push({
        label: "Job Details",
        href: `/candidate/jobs/${encodeURIComponent(sub[1])}`,
        current: sub.length === 2,
      });
      if (sub[2] === "apply") {
        segments.push({ label: "Apply", href: null, current: true });
      }
    }
    return segments;
  }

  if (section === "applications") {
    segments.push({ label: "Applications", href: "/candidate/applications", current: sub.length === 1 });
    if (sub.length >= 2) {
      segments.push({ label: "Details", href: null, current: true });
    }
    return segments;
  }

  segments.push({
    label: ROUTE_LABELS[section] || section.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    href: `/candidate/${section}`,
    current: true,
  });
  return segments;
}

function CandidateBreadcrumbInner() {
  const pathname = usePathname() || "/candidate/dashboard";
  const searchParams = useSearchParams();
  const router = useRouter();
  const isDashboard = pathname === "/candidate/dashboard";
  const [hasInAppBack, setHasInAppBack] = useState(false);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(NAV_HISTORY_KEY);
      const history = raw ? JSON.parse(raw) : [];
      const currentFull = pathname + (searchParams?.toString() ? `?${searchParams.toString()}` : "");
      if (Array.isArray(history)) {
        if (history[history.length - 1] !== currentFull) {
          const next = [...history, currentFull].slice(-20);
          window.sessionStorage.setItem(NAV_HISTORY_KEY, JSON.stringify(next));
          queueMicrotask(() => setHasInAppBack(next.length > 1));
        } else {
          queueMicrotask(() => setHasInAppBack(history.length > 1));
        }
      }
    } catch {
      queueMicrotask(() => setHasInAppBack(false));
    }
  }, [pathname, searchParams]);

  function handleBack() {
    if (hasInAppBack) {
      try {
        const raw = window.sessionStorage.getItem(NAV_HISTORY_KEY);
        const history = raw ? JSON.parse(raw) : [];
        if (Array.isArray(history) && history.length > 1) {
          history.pop();
          window.sessionStorage.setItem(NAV_HISTORY_KEY, JSON.stringify(history));
          router.back();
          return;
        }
      } catch {
        // Fall through to safe dashboard fallback
      }
    }
    router.push("/candidate/dashboard");
  }

  const segments = buildBreadcrumbSegments(pathname, searchParams);
  if (isDashboard || segments.length <= 1) {
    return null;
  }

  return (
    <div className={s.breadcrumbBar}>
      <button
        type="button"
        className={s.backBtn}
        aria-label="Go back"
        title="Go back"
        onClick={handleBack}
      >
        <ArrowLeft size={16} />
      </button>
      <nav aria-label="Breadcrumb" className={s.breadcrumbNav}>
        <ol className={s.breadcrumbList}>
          {segments.map((seg, idx) => (
            <li key={`${seg.label}-${idx}`} className={s.breadcrumbItem}>
              {idx > 0 && <ChevronRight size={14} className={s.breadcrumbSep} aria-hidden="true" />}
              {seg.current || !seg.href ? (
                <span className={s.breadcrumbActive} aria-current="page">
                  {seg.label}
                </span>
              ) : (
                <Link href={seg.href} className={s.breadcrumbLink}>
                  {seg.label}
                </Link>
              )}
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}

function CandidateBreadcrumb() {
  return (
    <Suspense fallback={null}>
      <CandidateBreadcrumbInner />
    </Suspense>
  );
}

function formatDate(value) {
  if (!value) return "Recently saved";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Recently saved";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function BuilderGate({ section, children }) {
  const [details, setDetails] = useState(null);
  useEffect(() => {
    function refresh() {
      try {
        setDetails(getProfileCompletionDetails());
      } catch {
        setDetails({ percentage: 0, incompleteSections: [] });
      }
    }
    refresh();
    window.addEventListener("careersphere-profile-updated", refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("careersphere-user-data-ready", refresh);
    return () => {
      window.removeEventListener("careersphere-profile-updated", refresh);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("careersphere-user-data-ready", refresh);
    };
  }, []);
  const thresholds = getUnlockThresholds();
  const minimum = section === "portfolio" ? thresholds.portfolio : thresholds.resume;
  const locked = details && details.percentage < minimum;
  if (!details) return <p role="status">Checking profile completion…</p>;
  if (!locked) return children;
  const pct = Math.min(100, Math.max(0, Number(details.percentage) || 0));
  return (
    <section className={s.gateCard} aria-labelledby="completion-title">
      <h2 id="completion-title">Please complete at least {minimum}% of your profile to continue.</h2>
      <p style={{ color: "var(--text-secondary)", margin: 0 }}>
        Your profile is currently {pct}% complete. Add a few more details to reach the {minimum}% target.
      </p>
      <div className={s.gateProgress}>
        <div className={s.gateProgressHead}>
          <span className={s.gateBadge}>{pct}% complete</span>
          <small style={{ color: "var(--text-secondary)" }}>Target: {minimum}%</small>
        </div>
        <div className={s.gateBar} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className={s.gateFill} style={{ width: `${pct}%` }} />
        </div>
      </div>
      {details.incompleteSections.length > 0 && (
        <ul className={s.gateList}>
          {details.incompleteSections.slice(0, 5).map(({ label }) => (
            <li key={label}>
              <PlusCircle size={15} aria-hidden="true" />
              <span>{label}</span>
            </li>
          ))}
        </ul>
      )}
      <div className={s.gateActions}>
        <Link className={s.gatePrimary} href="/candidate/profile">Complete Profile</Link>
        <Link className={s.gateSecondary} href="/candidate/dashboard">Dashboard</Link>
      </div>
    </section>
  );
}

export function Workspace({ children }) {
  const { currentUser } = useAuth();
  return <MemberWorkspace key={currentUser?.id}>{children}</MemberWorkspace>;
}

function ProfileReview({ pending, children }) {
  const [approved, setApproved] = useState(false);
  if (pending) {
    return (
      <div className={s.wrap}>
        <DashboardChat reviewing onProfileUpdated={() => setApproved(true)} />
      </div>
    );
  }
  return (
    <>
      {approved && <p className={s.box} role="status">Approved details saved to your Master Profile.</p>}
      {children}
    </>
  );
}

function MemberWorkspace({ children }) {
  const review = useState([]);
  const conversation = useState([]);
  const [proposals] = review;
  const path = usePathname();
  const current = path.split("/")[2];
  const mappedCurrent = current === "cv" ? "resume" : current;
  const group = current==="profile"?"dashboard":["saved-jobs", "applications"].includes(mappedCurrent) ? "jobs" : mappedCurrent;
  const router = useRouter();
  useEffect(() => {
    document
      .querySelector('[aria-label="Candidate workspace"] [aria-current]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [path]);
  const jobsNav = group === "jobs" && (
    <nav aria-label="Jobs" className={s.jobTabs}>
      {[
        ["jobs", "Job Finder"],
        ["saved-jobs", "Saved Jobs"],
        ["applications", "Applications"],
      ].map(([section, label]) => (
        <Link key={section} href={"/candidate/" + section}
          aria-current={current === section ? "page" : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  );
  return (
    <div className={s.shell}>
      <Navbar />
      <div className={s.body}>
        <label className={s.mobileNav}>
          Go to
          <select
            value={group}
            onChange={(event) => router.push("/candidate/" + event.target.value)}
          >
            {!navigation.some(([id]) => id === group) && (
              <option value={group}>Current page</option>
            )}
            {navigation.map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <nav aria-label="Candidate workspace" className={s.nav}>
          {navigation.map(([id, label, Icon]) => (
            <Link
              key={id}
              href={"/candidate/" + id}
              data-tour={`nav-${id}`}
              aria-current={group === id ? "page" : undefined}
            >
              <Icon size={18} />
              {label}
            </Link>
          ))}
        </nav>
        <main className={s.scroll} key={path}>
          <div className={s.workspaceContent}>
          <CandidateBreadcrumb />
          {path === "/candidate/jobs" ? (
            <header className={s.finderHeader}>
              <h1>Job Finder</h1>
              {jobsNav}
            </header>
          ) : jobsNav}
          <ReviewContext.Provider value={[...review, ...conversation]}>
            {path === "/candidate/profile" ? (
              <ProfileReview pending={proposals.some(item => !item._uiKey && !item.saved)}>{children}</ProfileReview>
            ) : ["resume", "cover-letters", "portfolio"].includes(path.split("/")[2]) ? (
              <BuilderGate section={path.split("/")[2]}>{children}</BuilderGate>
            ) : children}
          </ReviewContext.Provider>
          </div>
          <Footer member />
        </main>
      </div>
    </div>
  );
}

const APPLICATION_STATUS_OPTIONS = [
  "Saved",
  "Documents prepared",
  "Application website opened",
  "Applied — user confirmed",
  "Interview — user updated",
  "Rejected — user updated",
  "Offer received — user updated",
];

export default function Library() {
  const [previousLogin,setPreviousLogin]=useState(false);
  const [docs, setDocs] = useState(null);
  const [materials, setMaterials] = useState({});
  const [localApps, setApps] = useState([]);
  const [history, setHistory] = useState(null);
  const apps = mergeApplications(history || [], localApps);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    // The member workspace remounts on account changes.
    queueMicrotask(async () => {
      if (signal.aborted) return;
      try {
        const response = await fetch("/api/jobs/applications", { cache: "no-store", signal });
        if (!response.ok) throw new Error();
        const { applications } = await response.json();
        if (!Array.isArray(applications)) throw new Error();
        if (!signal.aborted) setHistory(applications);
      } catch {
        if (!signal.aborted) setHistory(false);
      }
    });
    return () => controller.abort();
  }, []);
  const [displayName, setDisplayName] = useState("");
  const router = useRouter();
  const [profile, setProfile] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState("");
  const [onboardingState, setOnboardingState] = useState(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showTour, setShowTour] = useState(false);
  const [tourRun, setTourRun] = useState(0);
  const handledReplay = useRef(false);
  const [unlockBanner, setUnlockBanner] = useState("");
  const [careerProfiles, setCareerProfiles] = useState([]);
  const [activeCareerProfile, setActiveCareerProfile] = useState(null);
  const [showCreateProfileModal, setShowCreateProfileModal] = useState(false);

  const loadCareerProfiles = useCallback(async () => {
    try {
      const resp = await fetch("/api/profiles", { cache: "no-store" });
      if (!resp.ok) return;
      const json = await resp.json();
      const list = json.profiles || [];
      setCareerProfiles(list);
      setActiveCareerProfile(list.find((p) => p.isActive) || list.find((p) => p.status === "available") || null);
    } catch {
      // Non-fatal on offline/unauthenticated render
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => { void loadCareerProfiles(); });
    window.addEventListener("careersphere-profile-updated", loadCareerProfiles);
    return () => window.removeEventListener("careersphere-profile-updated", loadCareerProfiles);
  }, [loadCareerProfiles]);

  async function handleSwitchProfile(profileId) {
    const resp = await fetch(`/api/profiles/${encodeURIComponent(profileId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "activate" }),
    });
    if (!resp.ok) return;
    await loadCareerProfiles();
    window.location.reload();
  }
  const dismissedVisitForUserRef = useRef("");
  const prevPctRef = useRef(null);
  const dialogRef = useRef(null);
  const composerSectionRef = useRef(null);
  const searchParams = useSearchParams();

  function scrollToComposer() {
    const target = composerSectionRef.current || document.getElementById("ai-composer-section");
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function getFirstMissingSection(currentProfile) {
    const p = currentProfile || {};
    const info = p.personalInfo || {};
    if (!info.fullName?.trim() || !info.email?.trim() || !info.mobile?.trim() || !(info.location?.trim() || info.city?.trim())) {
      return "personal-information";
    }
    if (!String(p.professionalSummary || p.summary || "").trim()) {
      return "professional-summary";
    }
    if (!Array.isArray(p.workExperience) || p.workExperience.length === 0) {
      return "work-experience";
    }
    if (!Array.isArray(p.education) || p.education.length === 0) {
      return "education";
    }
    if ((!Array.isArray(p.technicalSkills) || p.technicalSkills.length === 0) && (!Array.isArray(p.softSkills) || p.softSkills.length === 0)) {
      return "technical-skills";
    }
    if (!Array.isArray(p.projects) || p.projects.length === 0) {
      return "projects";
    }
    if (!Array.isArray(p.certifications) || p.certifications.length === 0) {
      return "certifications";
    }
    return "additional-information";
  }

  function handleCheckMissingInfo() {
    const latest = getProfileData() || profile;
    const firstMissing = getFirstMissingSection(latest);
    router.push(`/candidate/profile?mode=manual&section=${encodeURIComponent(firstMissing)}&missing=true`);
  }

  const refresh = useCallback(() => {
    try {
      const member = getCurrentMember();
      const p = getProfileData();
      setProfile(p);
      setDisplayName(p?.personalInfo?.fullName || member?.name || "Candidate");
      if (member?.id) {
        setDocs(
          listResumes()
            .slice()
            .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")))
        );
        setApps(getApplications());
        setMaterials({
          coverLetters: listCoverLetters(),
          portfolios: getPortfolioCollection().portfolios || [],
        });
      } else {
        setDocs([]);
        setApps([]);
      }
    } catch {
      setDocs([]);
      setApps([]);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("careersphere-user-data-ready", refresh);
    window.addEventListener("careersphere-profile-updated", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("careersphere-user-data-ready", refresh);
      window.removeEventListener("careersphere-profile-updated", refresh);
    };
  }, [refresh]);

  useEffect(() => {
    if (previewDoc && dialogRef.current && !dialogRef.current.open) {
      dialogRef.current.showModal();
    }
  }, [previewDoc]);

  useEffect(() => {
    if (!profile || !docs) return;
    const member = getCurrentMember();
    const uid = member?.id || "guest";
    const loginEventId = getLoginEventId(uid, member?.lastSignInAt || member?.last_sign_in_at || "");
    const state = readOnboardingState(member?.id);
    const pct = computeProfileCompletion(profile).percentage;
    const replay = searchParams?.get("replayTour") === "1";
    const welcomeTour = searchParams?.get("welcomeTour") === "1";

    const startReplay = replay && !handledReplay.current;
    handledReplay.current = replay;
    if (welcomeTour || startReplay) {
      const next = new URLSearchParams(searchParams);
      next.delete("welcomeTour");
      next.delete("replayTour");
      router.replace(`/candidate/dashboard${next.size ? "?" + next : ""}`, { scroll: false });
    }

    // One-time unlock celebration banner when crossing 20%
    const prev = prevPctRef.current;
    prevPctRef.current = pct;
    if (pct >= 20 && prev !== null && prev < 20 && typeof window !== "undefined") {
      const notifiedKey = `careersphere-unlocked-notified-${uid}`;
      if (!window.localStorage.getItem(notifiedKey)) {
        window.localStorage.setItem(notifiedKey, "1");
        queueMicrotask(() => {
          setUnlockBanner(`Profile reached ${pct}% — Resume Builder, Cover Letters & Online Portfolio are now unlocked!`);
        });
      }
    }

    queueMicrotask(() => {
      setOnboardingState(state);
      if (startReplay) {
        setShowOnboarding(false);
        setTourRun(run => run + 1);
        setShowTour(true);
        return;
      }
      if (!member?.id || showTour || dismissedVisitForUserRef.current === uid) return;
      if (shouldAutoLaunchOnboarding({ state, progressPercentage: pct, hasDocs: docs.length > 0 })) {
        setShowOnboarding(true);
        return;
      }
      if (pct < 20 && !state.tour_completed && !state.tour_skipped &&
          !hasTourBeenShownForLogin(uid, loginEventId) &&
          !document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')) {
        markTourShownForLogin(uid, loginEventId);
        setShowTour(true);
      }
    });
  }, [profile, docs, searchParams, router, showTour]);

  function followOnboardingWithTour(state) {
    setOnboardingState(state);
    setShowOnboarding(false);
    const member = getCurrentMember();
    if (!member?.id || state.tour_completed || state.tour_skipped || progress?.percentage >= 20) return;
    const loginEventId = getLoginEventId(member.id, member.lastSignInAt || member.last_sign_in_at || "");
    if (hasTourBeenShownForLogin(member.id, loginEventId)) return;
    markTourShownForLogin(member.id, loginEventId);
    setShowTour(true);
  }

  function docHref(doc, extra = "") {
    const isCv = doc.kind === "cv" || doc.resumeFormat === "academic-cv";
    return `/candidate/${isCv ? "cv" : "resume"}?id=${encodeURIComponent(doc.id)}${extra}`;
  }

  function handleDelete(id) {
    deleteResumeVersion(id);
    setConfirmDeleteId("");
    refresh();
  }

  const progress = profile && getProfileCompletionDetails(profile);
  const memberId = getCurrentMember()?.id;
  const firstName = String(displayName || "").trim().split(/\s+/)[0] || "";
  const isReturning = Boolean(previousLogin || progress?.percentage || docs?.length);
  const recentDocs = Array.isArray(docs) ? docs.slice(0, 3) : [];
  const recentApps = Array.isArray(apps) ? apps.slice(0, 3) : [];

  return (
    <div className={s.wrap}>
      {/* 1. Welcome Header */}
      <header className={`${s.welcomeHeader} ${s.dashSection} ${s.dashSection1}`}>
        <div className={s.welcomeTitleWrap}>
          <h1 className={s.welcomeTitle}>
            {isReturning
              ? `Welcome back${firstName ? `, ${firstName}` : ""}!`
              : `Welcome to CareerSphere${firstName ? `, ${firstName}` : ""}!`}
          </h1>
          <p className={s.welcomeSub}>Your next career opportunity starts here.</p>
        </div>
        <div className={profileStyles.headerRow}>
          <SwitchProfileDropdown
            profiles={careerProfiles}
            activeProfile={activeCareerProfile}
            onSwitch={handleSwitchProfile}
            onCreateNew={() => setShowCreateProfileModal(true)}
          />
          <Link href="/candidate/profile" className={profileStyles.headerBtn}>
            <Pencil size={14} aria-hidden="true" />
            Edit Profile
          </Link>
          <DashboardPhoto profile={profile} refresh={refresh}/>
          <button
            type="button"
            data-dashboard-tour-trigger
            className={`${s.tourBtn} ${profileStyles.headerBtn}`}
            onClick={() => {
              setShowOnboarding(false);
              setTourRun(run => run + 1);
              setShowTour(true);
            }}
          >
            <Play size={14} aria-hidden="true" />
            Guided Tour
          </button>
        </div>
      </header>

      <ActiveProfileCard
        activeProfile={activeCareerProfile}
        completionPercentage={progress?.percentage ?? activeCareerProfile?.completionPercentage ?? 0}
      />

      {showCreateProfileModal && (
        <CreateProfileModal
          profiles={careerProfiles}
          onClose={() => setShowCreateProfileModal(false)}
          onCreated={() => {
            setShowCreateProfileModal(false);
            window.location.reload();
          }}
        />
      )}

      {showOnboarding && (
        <OnboardingWizard
          memberId={memberId}
          initialState={onboardingState}
          onComplete={next => followOnboardingWithTour(next || readOnboardingState(memberId))}
          onSkip={next => followOnboardingWithTour(next || readOnboardingState(memberId))}
        />
      )}
      {unlockBanner && (
        <div
          role="status"
          style={{
            padding: "10px 14px",
            borderRadius: 10,
            background: "rgba(21, 128, 61, 0.12)",
            border: "1px solid rgba(21, 128, 61, 0.3)",
            color: "var(--success, #15803d)",
            fontWeight: 600,
            fontSize: 13.5,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            marginBottom: 12,
          }}
        >
          <span>{unlockBanner}</span>
          <button
            type="button"
            onClick={() => setUnlockBanner("")}
            style={{ background: "transparent", border: 0, cursor: "pointer", fontWeight: 700, color: "inherit" }}
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      )}
      {showTour && !showOnboarding && <GuidedTour
        key={tourRun}
        open
        progressPercentage={progress?.percentage || 0}
        onClose={() => {
          const uid = memberId || "guest";
          const member = getCurrentMember();
          const loginEventId = getLoginEventId(uid, member?.lastSignInAt || member?.last_sign_in_at || "");
          markTourShownForLogin(uid, loginEventId);
          dismissedVisitForUserRef.current = uid;
          setShowTour(false);
        }}
        onComplete={() => {
          if (memberId) void persistOnboardingState({ tour_completed: true, tour_skipped: false }, memberId);
        }}
        onSkip={() => {
          if (memberId) void persistOnboardingState({ tour_completed: false, tour_skipped: true }, memberId);
        }}
      />}

      {/* 2. Update Your Information — Primary AI Composer */}
      <div className={`${s.dashSection} ${s.dashSection2}`}>
        <DashboardChat
          sectionRef={composerSectionRef}
          onProfileUpdated={refresh}
          onLoginState={setPreviousLogin}
        />
      </div>

      {/* 3. Your Career Journey */}
      {progress && docs ? (
        <div className={`${s.dashSection} ${s.dashSection3}`}>
          <Journey
            previousLogin={previousLogin}
            progress={progress}
            profile={profile}
            docs={docs}
            coverLetters={materials.coverLetters || []}
            portfolios={materials.portfolios || []}
            onCompleteProfile={scrollToComposer}
            onCheckMissingInfo={handleCheckMissingInfo}
          />
        </div>
      ) : (
        <section className={`${s.journeySection} ${s.dashSection} ${s.dashSection3}`} role="status" aria-live="polite" aria-label="Loading career journey">
          <div className={s.stageCard} style={{ minHeight: 112, display: "grid", alignItems: "center" }}>
            <span style={{ color: "var(--text-secondary)", fontSize: 13.5 }}>Loading your Career Journey…</span>
          </div>
        </section>
      )}

      {/* 4 & 5. My Documents and Application History (2-column balanced grid) */}
      <div className={`${s.bottomGrid} ${s.dashSection} ${s.dashSection4}`}>
        <section id="my-documents" className={s.bottomCard} aria-label="My Documents">
          <div className={s.bottomCardHead}>
            <h2>My Documents</h2>
            <div className={s.headActions}>
              {docs?.length > 0 && (
                <Link href="/candidate/resume" className={`${s.actionBtn} ${s.actionBtnPrimary}`}>
                  <Plus size={14} aria-hidden="true" /> New Resume
                </Link>
              )}
              <Link href="/candidate/documents" className={`${s.actionBtn} ${s.actionBtnNeutral}`}>
                View All Documents
              </Link>
            </div>
          </div>

          {!docs ? (
            <p style={{ margin: 0, color: "var(--text-muted)" }}>Loading documents…</p>
          ) : !recentDocs.length ? (
            <Empty
              icon={FileText}
              href={progress?.resumeUnlocked ? "/candidate/resume" : "/candidate/profile"}
              action={progress?.resumeUnlocked ? "Create a resume" : "Build Master Profile"}
            >
              {progress?.resumeUnlocked
                ? "Turn your approved profile into an ATS-ready resume."
                : "Reach 20% profile completion to create your first resume."}
            </Empty>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {recentDocs.map((doc) => {
                const isCv = doc.kind === "cv" || doc.resumeFormat === "academic-cv";
                return (
                  <article key={doc.id} className={s.itemRow}>
                    <div style={{ display: "grid", gap: 2 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <strong>{doc.title || "Untitled Resume"}</strong>
                        <span className={s.typeBadge}>
                          {isCv ? "CV" : "Resume"}
                        </span>
                      </div>
                      <small style={{ color: "var(--text-secondary)" }}>
                        Updated {formatDate(doc.updatedAt)}
                      </small>
                    </div>

                    <div className={s.itemActions}>
                      <button
                        type="button"
                        className={`${s.actionBtn} ${s.actionBtnNeutral}`}
                        onClick={() => setPreviewDoc(doc)}
                      >
                        <Eye size={14} aria-hidden="true" /> Preview
                      </button>
                      <Link
                        href={docHref(doc)}
                        className={`${s.actionBtn} ${s.actionBtnNeutral}`}
                      >
                        <Pencil size={14} aria-hidden="true" /> Edit
                      </Link>
                      <DownloadPdf doc={doc} candidateName={displayName} />
                      {confirmDeleteId === doc.id ? (
                        <span className={s.itemActions}>
                          <button
                            type="button"
                            className={`${s.actionBtn} ${s.actionBtnConfirmDanger}`}
                            onClick={() => handleDelete(doc.id)}
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            className={`${s.actionBtn} ${s.actionBtnNeutral}`}
                            onClick={() => setConfirmDeleteId("")}
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          className={`${s.actionBtn} ${s.actionBtnIconDanger}`}
                          aria-label={`Delete ${doc.title || "document"}`}
                          onClick={() => setConfirmDeleteId(doc.id)}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section id="application-history" className={s.bottomCard} aria-label="Application History">
          <div className={s.bottomCardHead}>
            <h2>Application History{history && ` · ${completedCount(apps)} completed`}</h2>
            <Link href="/candidate/applications" className={`${s.actionBtn} ${s.actionBtnNeutral}`}>
              View All Applications
            </Link>
          </div>

          {history === false && <p role="status">Couldn’t load saved applications. Open All Applications to retry.</p>}
          {!recentApps.length && !history ? (
            history === null && <p role="status">Loading applications…</p>
          ) : !recentApps.length ? (
            <Empty icon={BriefcaseBusiness} href="/candidate/jobs" action="Find jobs">
              Choose a role to prepare your application and track it here.
            </Empty>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {recentApps.map((app) => (
                <article key={app.id} className={s.itemRow}>
                  <div style={{ display: "grid", gap: 2 }}>
                    <strong>{app.jobTitle || "Job Application"}</strong>
                    <small style={{ color: "var(--text-secondary)" }}>
                      {app.company || "Employer"}{app.location ? ` · ${app.location}` : ""} · {formatDate(app.updatedAt)}
                    </small>
                  </div>
                  <div className={s.itemActions}>
                    {history && history.includes(app) ? (
                      <span style={{ textTransform: "capitalize" }}>
                        {app.status === "started" ? app.preparationStage || "Preparing application" : app.status}
                      </span>
                    ) : (
                      <RoyalSelect
                        variant="pill"
                        ariaLabel={`Application status for ${app.jobTitle || "job"}`}
                        value={app.status || "Saved"}
                        onChange={(nextStatus) => {
                          updateApplicationStatus(app.id, nextStatus);
                          refresh();
                        }}
                        options={APPLICATION_STATUS_OPTIONS.map((opt) => ({
                          value: opt,
                          label: opt,
                          dotColor: /offer/i.test(opt)
                            ? "#10B981"
                            : /rejected/i.test(opt)
                              ? "#EF4444"
                              : /interview/i.test(opt)
                                ? "#F59E0B"
                                : /saved/i.test(opt)
                                  ? "#94A3B8"
                                  : "#2563EB",
                        }))}
                      />
                    )}
                    <Link
                      href={`/candidate/applications/${encodeURIComponent(app.id)}`}
                      className={`${s.actionBtn} ${s.actionBtnNeutral}`}
                    >
                      View details
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {previewDoc && (
        <dialog
          ref={dialogRef}
          closedby="any"
          onClose={() => setPreviewDoc(null)}
          onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
          aria-label="Document preview"
          style={{
            margin: "auto",
            width: "min(840px, 95vw)",
            maxHeight: "92dvh",
            borderRadius: 20,
            border: "1px solid var(--border-subtle)",
            background: "var(--bg-surface)",
            color: "var(--text-primary)",
            boxShadow: "0 20px 50px rgba(15, 23, 42, 0.16)",
            padding: 24,
            position: "relative",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, gap: 12 }}>
            <strong style={{ fontSize: 18, fontWeight: 700 }}>{previewDoc.title || "Document Preview"}</strong>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <Link href={docHref(previewDoc)} className={s.primary} style={{ padding: "6px 12px" }}>
                Edit Document
              </Link>
              <button
                type="button"
                aria-label="Close"
                title="Close"
                onClick={() => dialogRef.current?.close()}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: "50%",
                  border: "none",
                  background: "transparent",
                  color: "var(--text-secondary)",
                  fontSize: 20,
                  lineHeight: 1,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
              >
                ×
              </button>
            </div>
          </div>
          <div style={{ overflow: "auto", background: "#fff", borderRadius: 8 }}>
            <DeferredPreview
              template={previewDoc.selectedTemplate || previewDoc.templateId || "enhancv-classic-slate"}
              profile={previewDoc.snapshot ? forPrint(previewDoc.snapshot, previewDoc.selectedTemplate || "") : profile || {}}
              customization={previewDoc.customization || {}}
            />
          </div>
        </dialog>
      )}
    </div>
  );
}
