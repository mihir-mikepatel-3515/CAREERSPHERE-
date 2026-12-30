
"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard,
  UserRound,
  FileText,
  Globe,
  Settings,
  LogOut,
  Menu,
  X,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Home,
  LockKeyhole,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Orbit,
  Bell,
} from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import { computeProfileCompletion } from "@/lib/profileProgress.mjs";
import Footer from "../layout/Footer";
import { getCurrentMember, logoutMember } from "@/lib/memberAuth";
import { NotificationsContext, useWorkspaceNotifications } from "./useWorkspaceNotifications";
import CandidateIdentity from "../layout/CandidateIdentity";
import GlobalSearch from "../layout/GlobalSearch";
import ThemeToggle from "@/app/components/common/ThemeToggle";
import { scrollAndFocusTarget } from "@/lib/scrollToField";
import {
  getProfileData,
  calculateProfileCompletion,
  canAccessResume,
  getUnlockThresholds,
} from "@/lib/profileManager";

import { navigation } from "./navigation";

const PAGE_NAMES = {
  candidate: "Workspace",
  dashboard: "Dashboard",
  cv: "CV Builder",
  profile: "My Profile",
  resume: "Resume Studio",
  "cover-letters": "Cover Letter Studio",
  jobs: "Find Jobs",
  "saved-jobs": "Saved Jobs",
  applications: "Job Tracker",
  portfolio: "Portfolio Studio",
  ats: "ATS Analyzer",
  "ai-chat": "AI Agent Studio",
  interview: "Interview Studio",
  "career-development": "Career Development",
  notifications: "Notifications",
  settings: "Settings",
};

function CandidateSidebarNav({
  pathname,
  navigation,
  closeSidebar,
  collapsed,
  onExpandSidebar,
  notifications,
}) {
  const searchParams = useSearchParams();
  const [activeTooltip, setActiveTooltip] = useState(null);

  function showTooltip(event, label) {
    if (!collapsed) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    setActiveTooltip({
      label,
      top: bounds.top + bounds.height / 2,
      left: bounds.right + 10,
    });
  }

  function hideTooltip() {
    setActiveTooltip(null);
  }

  function isNavigationActive(href) {
    if (href === "/candidate/dashboard") {
      return pathname === "/candidate/dashboard" || pathname === "/candidate";
    }

    if (href === "/candidate/profile?mode=manual") {
      return pathname === "/candidate/profile" && searchParams?.get("mode") === "manual";
    }

    if (href === "/candidate/profile") {
      return pathname === "/candidate/profile" && searchParams?.get("mode") !== "manual";
    }

    return pathname === href || pathname?.startsWith(`${href}/`);
  }

  const activeGroup = navigation.find((group) =>
    group.items.some((item) => isNavigationActive(item.href))
  );
  const [openGroups, setOpenGroups] = useState(() =>
    Object.fromEntries(navigation.map((group) => [group.title, true]))
  );

  function toggleGroup(title) {
    hideTooltip();
    if (collapsed) onExpandSidebar();
    setOpenGroups((prev) => ({ ...prev, [title]: !prev[title] }));
  }

  return (
    <>
    <nav className="cs-sidebar-nav" aria-label="Candidate workspace" onScroll={hideTooltip}>
      {navigation.map((group) => {
        const GroupIcon = group.icon;
        const isExpanded = collapsed ? false : openGroups[group.title] !== false;
        const isGroupActive = activeGroup?.title === group.title;
        const groupId = `cs-nav-group-${group.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

        return (
          <div className="cs-nav-group" key={group.title}>
            <button
              type="button"
              className={`cs-nav-group-toggle ${isGroupActive ? "is-active" : ""}`}
              onClick={() => toggleGroup(group.title)}
              aria-expanded={isExpanded}
              aria-controls={groupId}
              aria-label={`${group.title} navigation group${isExpanded ? ", expanded" : ", collapsed"}`}
              onMouseEnter={(event) => showTooltip(event, group.title)}
              onMouseLeave={hideTooltip}
              onFocus={(event) => showTooltip(event, group.title)}
              onBlur={hideTooltip}
            >
              <GroupIcon size={17} strokeWidth={1.9} aria-hidden="true" />
              <span>{group.title}</span>
              <ChevronDown
                size={15}
                className={`cs-nav-group-chevron ${isExpanded ? "is-expanded" : ""}`}
                aria-hidden="true"
              />
            </button>

            <div
              id={groupId}
              className={`cs-nav-group-panel ${isExpanded ? "is-expanded" : ""}`}
              aria-hidden={!isExpanded}
            >
              <div className="cs-nav-group-items">
                {group.items.map((item) => {
                  const label = item.label;
                  const Icon = item.icon;
                  const isActive = isNavigationActive(item.href);
                  const alerts = item.href === "/candidate/notifications" && (notifications?.items?.length || 0) > 0;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => {
                        hideTooltip();
                        closeSidebar();
                      }}
                      aria-current={isActive ? "page" : undefined}
                      aria-label={collapsed ? label : undefined}
                      onMouseEnter={(event) => showTooltip(event, label)}
                      onMouseLeave={hideTooltip}
                      onFocus={(event) => showTooltip(event, label)}
                      onBlur={hideTooltip}
                      tabIndex={isExpanded ? 0 : -1}
                      className={`cs-nav-link ${isActive ? "cs-nav-active" : ""}`}
                    >
                      <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
                      <span>{label}</span>
                      {alerts && collapsed && <b className="cs-alert-count">{notifications.items.length}</b>}
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })}
    </nav>
    {collapsed && activeTooltip && typeof document !== "undefined" && createPortal(
      <span
        id="cs-sidebar-tooltip"
        className="cs-sidebar-tooltip"
        role="tooltip"
        style={{ top: activeTooltip.top, left: activeTooltip.left }}
      >
        {activeTooltip.label}
      </span>,
      document.body
    )}
    </>
  );
}

function CandidateShellContent({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { currentUser: authUser, logoutUser } = useAuth();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const notifications = useWorkspaceNotifications(pathname, authUser?.id);
  const menuWrapRef = useRef(null);
  const sidebarRef = useRef(null);
  const mobileMenuButtonRef = useRef(null);
  const sidebarOpenRef = useRef(false);
  const previousSidebarOpen = useRef(false);
  const [prevPathname, setPrevPathname] = useState(pathname);

  function handleGoBack() {
    const hasSameOriginHistory =
      window.history.length > 1 &&
      document.referrer &&
      new URL(document.referrer).origin === window.location.origin;

    if (hasSameOriginHistory) router.back();
    else router.replace("/candidate/dashboard");
  }

  useEffect(() => {
    function handleOutside(event) {
      if (menuWrapRef.current && !menuWrapRef.current.contains(event.target)) {
        setProfileMenuOpen(false);
      }
      if (sidebarOpenRef.current && sidebarRef.current && !sidebarRef.current.contains(event.target)) {
        closeSidebar();
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setProfileMenuOpen(false);
        if (sidebarOpenRef.current) closeSidebar();
        return;
      }

      if (event.key !== "Tab" || !sidebarOpenRef.current || !sidebarRef.current) return;
      const focusable = [...sidebarRef.current.querySelectorAll(
        'a[href]:not([tabindex="-1"]), input, button:not([disabled])'
      )].filter((element) => element.offsetParent !== null);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    sidebarOpenRef.current = sidebarOpen;
    if (sidebarOpen) {
      sidebarRef.current?.querySelector(".cs-mobile-close")?.focus();
    } else if (previousSidebarOpen.current) {
      mobileMenuButtonRef.current?.focus();
    }
    previousSidebarOpen.current = sidebarOpen;
  }, [sidebarOpen]);

  useEffect(() => {
    const mobileBreakpoint = window.matchMedia("(max-width: 760px)");
    const resetCollapsedState = () => {
      if (mobileBreakpoint.matches) setSidebarCollapsed(false);
    };
    resetCollapsedState();
    mobileBreakpoint.addEventListener("change", resetCollapsedState);
    return () => mobileBreakpoint.removeEventListener("change", resetCollapsedState);
  }, []);

  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setProfileMenuOpen(false);
    setSidebarOpen(false);
  }
  const [member, setMember] = useState(null);
  const [profile, setProfile] = useState(null);
  const [completion, setCompletion] = useState(0);
  const [profileLoaded, setProfileLoaded] = useState(false);

  const [profileRefreshKey, setProfileRefreshKey] = useState(0);

  // Load member and approved profile information.
  useEffect(() => {
    function loadMemberDetails() {
      const currentMember = authUser || getCurrentMember();
      const currentProfile = getProfileData();

      setMember(currentMember);
      setProfile(currentProfile);
      setCompletion(calculateProfileCompletion(currentProfile));
      setProfileLoaded(true);
    }

    loadMemberDetails();

    window.addEventListener("storage", loadMemberDetails);
    window.addEventListener("focus", loadMemberDetails);

    return () => {
      window.removeEventListener("storage", loadMemberDetails);
      window.removeEventListener("focus", loadMemberDetails);
    };
  }, [profileRefreshKey, authUser]);

  // Refresh profile and access status after profile changes.
  useEffect(() => {
    function handleProfileUpdate() {
      setProfileRefreshKey((current) => current + 1);
    }

    window.addEventListener(
      "careersphere-profile-updated",
      handleProfileUpdate
    );

    return () => {
      window.removeEventListener(
        "careersphere-profile-updated",
        handleProfileUpdate
      );
    };
  }, []);

  // Scroll & focus smoothly when clicking section triggers, anchors, or form labels inside workspace
  useEffect(() => {
    function handleWorkspaceClick(event) {
      const anchor = event.target?.closest?.("a[href^='#']");
      if (anchor) {
        const hash = anchor.getAttribute("href");
        if (hash && hash.length > 1) {
          const target = document.querySelector(hash);
          if (target) {
            event.preventDefault();
            scrollAndFocusTarget(target, { block: "start", focusFirstInput: true });
          }
        }
        return;
      }

      const accordionBtn = event.target?.closest?.(".cs-all-profile-accordion-trigger");
      if (accordionBtn) {
        const card = accordionBtn.closest(".cs-all-profile-accordion");
        if (card) {
          scrollAndFocusTarget(card, { block: "nearest", focusFirstInput: false });
        }
      }
    }

    document.addEventListener("click", handleWorkspaceClick);
    return () => document.removeEventListener("click", handleWorkspaceClick);
  }, []);

  function closeSidebar() {
    sidebarOpenRef.current = false;
    setSidebarOpen(false);
  }

  function openSidebar() {
    sidebarOpenRef.current = true;
    setSidebarOpen(true);
  }

  async function handleLogout() {
    await logoutUser().catch(() => null);
    logoutMember();
    setMember(null);
    setProfile(null);
    setProfileLoaded(false);
    setProfileMenuOpen(false);
    router.replace("/login");
  }

  const memberName =
    profile?.personalInfo?.fullName ||
    member?.name ||
    "Candidate";

  const memberEmail =
    profile?.personalInfo?.email ||
    member?.email ||
    "";



  const segments = pathname?.split("/").filter(Boolean) || [];
  const currentPage = segments[segments.length - 1];
  const parentPage = segments[segments.length - 2];

  const pageTitle =
    PAGE_NAMES[currentPage] ||
    (parentPage === "jobs"
      ? "Job Details"
      : parentPage === "applications"
        ? "Application Details"
        : currentPage?.replaceAll("-", " ")) ||
    "Dashboard";

  const isResumePage =
    pathname === "/candidate/resume" ||
    pathname.startsWith("/candidate/resume/");

  const isCvPage =
    pathname === "/candidate/cv" ||
    pathname.startsWith("/candidate/cv/");

  const isPortfolioPage =
    pathname === "/candidate/portfolio" ||
    pathname.startsWith("/candidate/portfolio/");

  const isCoverLetterPage =
    pathname === "/candidate/cover-letters" ||
    pathname.startsWith("/candidate/cover-letters/");

  const progressDetails = computeProfileCompletion(profile || {});
  const canonicalCompletion = profileLoaded ? progressDetails.percentage : completion;
  const buildersUnlocked = profileLoaded && canonicalCompletion >= 20;

  const isLocked =
    (isResumePage || isCvPage || isCoverLetterPage || isPortfolioPage) &&
    (!profileLoaded || !buildersUnlocked);

const { resume: resumeThreshold } = getUnlockThresholds();
const requiredCompletion = resumeThreshold;

  const lockedTitle = isPortfolioPage
    ? "Unlock Your Online Portfolio"
    : isCoverLetterPage
      ? "Unlock Your Cover Letters"
      : isCvPage
        ? "Unlock Your CV Builder"
        : "Unlock Your AI Resume Builder";

  const lockedDescription = isPortfolioPage
    ? `Complete and approve at least ${resumeThreshold}% of your Master Profile to unlock your Online Portfolio.`
    : isCoverLetterPage
      ? `Complete and approve at least ${resumeThreshold}% of your Master Profile to unlock Cover Letters.`
      : isCvPage
        ? `Complete and approve at least ${resumeThreshold}% of your Master Profile to unlock your CV Builder.`
        : `Complete and approve at least ${resumeThreshold}% of your Master Profile to start building your professional resume.`;

  const remaining = Math.max(0, requiredCompletion - canonicalCompletion);

  return (
    <div className={`cs-dashboard ${sidebarCollapsed ? "is-sidebar-collapsed" : ""}`}>
      {sidebarOpen && (
        <button
          type="button"
          className="cs-sidebar-overlay"
          onClick={closeSidebar}
          aria-label="Close sidebar"
        />
      )}

      <aside
        id="cs-candidate-sidebar"
        ref={sidebarRef}
        role={sidebarOpen ? "dialog" : "complementary"}
        aria-label="Candidate workspace navigation"
        aria-modal={sidebarOpen ? "true" : undefined}
        className={`cs-sidebar ${sidebarOpen ? "cs-sidebar-open" : ""} ${sidebarCollapsed ? "cs-sidebar-collapsed" : ""}`}
      >
        <div className="cs-sidebar-brand">
          <Link
            href="/candidate/dashboard"
            className="cs-brand-logo"
            onClick={closeSidebar}
            aria-label="CareerSphere dashboard"
          >
            <span className="cs-brand-icon"><Orbit size={19} strokeWidth={2.2} /></span>
            <span className="cs-brand-wordmark">Career<span>Sphere</span></span>
          </Link>

          <button
            type="button"
            className="cs-sidebar-collapse-toggle"
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!sidebarCollapsed}
            aria-controls="cs-candidate-sidebar"
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {sidebarCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>

          <button
            type="button"
            className="cs-mobile-close"
            onClick={closeSidebar}
            aria-label="Close menu"
          >
            <X size={21} />
          </button>
        </div>

        <div className="cs-workspace-label">
          CANDIDATE WORKSPACE
        </div>

        <Suspense fallback={<nav className="cs-sidebar-nav" />}>
          <CandidateSidebarNav
            pathname={pathname}
            navigation={navigation}
            notifications={notifications}
            closeSidebar={closeSidebar}
            collapsed={sidebarCollapsed}
            onExpandSidebar={() => setSidebarCollapsed(false)}
          />
        </Suspense>

        <div className="cs-sidebar-bottom">
          <Link
            href="/jobs"
            className="cs-nav-link"
            onClick={closeSidebar}
            aria-label={sidebarCollapsed ? "Explore Public Site" : undefined}
            title="Explore Public Site"
          >
            <Home size={19} />
            <span>Explore Public Site</span>
          </Link>

          <button
            type="button"
            className="cs-nav-link cs-logout-link cs-sidebar-logout"
            onClick={handleLogout}
            aria-label={sidebarCollapsed ? "Sign Out" : undefined}
            title="Sign Out"
          >
            <LogOut size={19} />
            <span>Sign Out</span>
          </button>

        </div>
      </aside>

      <div className="cs-dashboard-main">
        <header className="cs-topbar">
          <div className="cs-topbar-left">
            <button
              type="button"
              className="cs-mobile-menu"
              ref={mobileMenuButtonRef}
              onClick={openSidebar}
              aria-label="Open menu"
              aria-expanded={sidebarOpen}
              aria-controls="cs-candidate-sidebar"
            >
              <Menu size={23} />
            </button>

            <div className="cs-breadcrumb">
              <Link href="/" className="cs-breadcrumb-home" title="Go to the CareerSphere home page">
                Workspace
              </Link>
              <span className="cs-breadcrumb-divider">/</span>
              <strong>{pageTitle}</strong>
            </div>
          </div>

          <div className="cs-topbar-right">
            <GlobalSearch />

            <ThemeToggle className="cs-topbar-theme-toggle" />

            <Link
              href="/candidate/notifications"
              className="cs-bell-btn"
              aria-label={`Notifications (${notifications.items.length}), ${notifications.unreadCount} unread`}
              title={`${notifications.unreadCount} unread`}
            >
              <Bell size={18} />
              {notifications.unreadCount > 0 && (
                <span className="cs-bell-badge">{notifications.unreadCount}</span>
              )}
            </Link>

            <div className="cs-profile-menu-wrap" ref={menuWrapRef}>
              <CandidateIdentity name={memberName} photo={profile?.personalInfo?.profilePhoto}
                open={profileMenuOpen} onClose={() => setProfileMenuOpen(false)}
                onToggle={() => setProfileMenuOpen(open => !open)} />
                  {profileMenuOpen && (
                    <div
                      id="cs-profile-dropdown"
                      className="cs-profile-dropdown"
                      aria-label="User menu"
                    >
                      <div className="cs-dropdown-member">
                        <strong>{memberName}</strong>
                        <span>{memberEmail}</span>
                      </div>

                      <Link
                        href="/candidate/dashboard"
                        onClick={() => setProfileMenuOpen(false)}
                      >
                        <LayoutDashboard size={17} />
                        Workspace
                      </Link>

                      {buildersUnlocked ? (
                        <Link
                          href="/candidate/resume"
                          onClick={() => setProfileMenuOpen(false)}
                        >
                          <FileText size={17} />
                          Resume Builder
                        </Link>
                      ) : (
                        <button
                          type="button"
                          className="cs-dropdown-locked"
                          disabled
                          title={`Complete ${resumeThreshold}% of your profile to unlock. Current: ${canonicalCompletion}%.`}
                        >
                          <LockKeyhole size={17} />
                          <span className="cs-dropdown-lock-copy">
                            <strong>Resume Builder</strong>
                            <small>
                              Complete {resumeThreshold}% of profile to unlock
                              {profileLoaded ? ` · ${canonicalCompletion}% complete` : " · Checking progress"}
                            </small>
                          </span>
                        </button>
                      )}

                      {buildersUnlocked ? (
                        <Link
                          href="/candidate/cover-letters"
                          onClick={() => setProfileMenuOpen(false)}
                        >
                          <FileText size={17} />
                          Cover Letters
                        </Link>
                      ) : (
                        <button
                          type="button"
                          className="cs-dropdown-locked"
                          disabled
                          title={`Complete ${resumeThreshold}% of your profile to unlock. Current: ${canonicalCompletion}%.`}
                        >
                          <LockKeyhole size={17} />
                          <span className="cs-dropdown-lock-copy">
                            <strong>Cover Letters</strong>
                            <small>
                              Complete {resumeThreshold}% of profile to unlock
                              {profileLoaded ? ` · ${canonicalCompletion}% complete` : " · Checking progress"}
                            </small>
                          </span>
                        </button>
                      )}

                      <Link
                        href="/candidate/dashboard?replayTour=1"
                        onClick={() => setProfileMenuOpen(false)}
                      >
                        <Orbit size={17} />
                        Replay Guided Tour
                      </Link>

                      {buildersUnlocked ? (
                        <Link
                          href="/candidate/portfolio"
                          onClick={() => setProfileMenuOpen(false)}
                        >
                          <Globe size={17} />
                          Online Portfolio
                        </Link>
                      ) : (
                        <button
                          type="button"
                          className="cs-dropdown-locked"
                          disabled
                          title={`Complete ${resumeThreshold}% of your profile to unlock. Current: ${canonicalCompletion}%.`}
                        >
                          <LockKeyhole size={17} />
                          <span className="cs-dropdown-lock-copy">
                            <strong>Online Portfolio</strong>
                            <small>
                              Complete {resumeThreshold}% of profile to unlock
                              {profileLoaded ? ` · ${canonicalCompletion}% complete` : " · Checking progress"}
                            </small>
                          </span>
                        </button>
                      )}

                      <Link
                        href="/candidate/profile"
                        onClick={() => setProfileMenuOpen(false)}
                      >
                        <UserRound size={17} />
                        My Profile
                      </Link>

                      <Link
                        href="/candidate/settings"
                        onClick={() => setProfileMenuOpen(false)}
                      >
                        <Settings size={17} />
                        Account Settings
                      </Link>

                      <Link
                        href="/contact"
                        onClick={() => setProfileMenuOpen(false)}
                      >
                        <Home size={17} />
                        Contact Support
                      </Link>

                      <button
                        type="button"
                        onClick={handleLogout}
                      >
                        <LogOut size={17} />
                        Sign Out
                      </button>
                    </div>
                  )}
            </div>
          </div>
        </header>

        <main className="cs-dashboard-content">
          <button
            type="button"
            className="cs-workspace-back"
            aria-label="Go back"
            title="Go back"
            onClick={handleGoBack}
          >
            <ArrowLeft size={17} aria-hidden="true" />
          </button>
          {!profileLoaded && (isResumePage || isCvPage || isCoverLetterPage || isPortfolioPage) && (
            <section className="cs-access-gate">
              <div className="cs-access-icon">
                <LockKeyhole size={34} />
              </div>

              <h2>Loading your profile progress...</h2>
              <p>Please wait while we verify your access.</p>
            </section>
          )}

          {profileLoaded && isLocked ? (
            <section className="cs-access-gate">
              <div className="cs-access-icon">
                <LockKeyhole size={34} />
              </div>

              <span className="cs-access-eyebrow">
                PROFILE COMPLETION REQUIRED
              </span>

              <h1>{lockedTitle}</h1>

              <p className="cs-access-description">
                {lockedDescription}
              </p>

              <div className="cs-access-progress-card">
                <div className="cs-access-progress-heading">
                  <span>Your profile completion</span>
                  <strong>{canonicalCompletion}% complete · Target: {requiredCompletion}%</strong>
                </div>

                <div
                  className="cs-access-progress-track"
                  role="progressbar"
                  aria-valuenow={canonicalCompletion}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="cs-access-progress-fill"
                    style={{ width: `${canonicalCompletion}%` }}
                  />
                </div>

                <div className="cs-access-progress-footer">
                  <span>
                    Target: {requiredCompletion}%
                  </span>
                  <span>
                    {remaining}% remaining
                  </span>
                </div>
              </div>

              {progressDetails.incompleteSections?.length > 0 && (
                <div style={{ width: "100%", maxWidth: 460, margin: "0 auto 14px", textAlign: "left" }}>
                  <p style={{ fontSize: "12.5px", fontWeight: 600, color: "var(--text-secondary)", margin: "0 0 8px" }}>
                    Missing sections (click to complete):
                  </p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                    {progressDetails.incompleteSections.map((sec) => (
                      <Link
                        key={sec.key}
                        href={`/candidate/profile?section=${encodeURIComponent(sec.key)}&missing=true`}
                        style={{
                          padding: "5px 11px",
                          borderRadius: "999px",
                          fontSize: "12px",
                          fontWeight: 600,
                          background: "var(--bg-surface)",
                          border: "1px solid var(--border-subtle)",
                          color: "var(--accent-primary)",
                          textDecoration: "none",
                        }}
                      >
                        + {sec.label}
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              <div className="cs-access-requirement">
                <CheckCircle2 size={19} />
                <span>
                  Only approved profile information counts toward completion.
                </span>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", justifyContent: "center", alignItems: "center" }}>
                <Link
                  href="/candidate/profile"
                  className="cs-access-button"
                >
                  Complete Profile
                  <ArrowRight size={18} />
                </Link>
                <Link
                  href="/candidate/dashboard?replayTour=1"
                  className="cs-secondary-button"
                  style={{ padding: "10px 16px", borderRadius: "10px", textDecoration: "none", fontWeight: 600 }}
                >
                  Take Quick Tour
                </Link>
                <Link
                  href="/candidate/dashboard"
                  className="cs-secondary-button"
                  style={{ padding: "10px 16px", borderRadius: "10px", textDecoration: "none", fontWeight: 600 }}
                >
                  Dashboard
                </Link>
              </div>

              <span className="cs-access-note">
                Your progress is saved as you complete and approve profile sections.
              </span>
            </section>
          ) : (
            <NotificationsContext.Provider value={notifications}>{children}</NotificationsContext.Provider>
          )}
          <Footer />
        </main>
      </div>
    </div>
  );
}

export default function CandidateShell({ children }) {
  return (
    <Suspense
      fallback={
        <div className="cs-dashboard">
          <div className="cs-dashboard-main">
            <main className="cs-dashboard-content" aria-busy="true" />
          </div>
        </div>
      }
    >
      <CandidateShellContent>{children}</CandidateShellContent>
    </Suspense>
  );
}
