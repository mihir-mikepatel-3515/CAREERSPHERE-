
"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  PanelTop,
  LayoutDashboard,
  UserCircle,
  UserRound,
  UserPen,
  FolderKanban,
  FileText,
  BookOpenText,
  PanelsTopLeft,
  BriefcaseBusiness,
  Bookmark,
  BellRing,
  ClipboardList,
  Globe,
  Mail,
  MailOpen,
  Settings,
  Settings2,
  LogOut,
  Menu,
  X,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Home,
  GalleryVerticalEnd,
  LifeBuoy,
  Headset,
  LockKeyhole,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Orbit,
  Bell,
  MessagesSquare,
  ScanSearch,
  Bot,
  Route,
  Wrench,
} from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import { getCurrentMember, logoutMember } from "@/lib/memberAuth";
import ThemeToggle from "@/app/components/common/ThemeToggle";
import { scrollAndFocusTarget } from "@/lib/scrollToField";
import {
  getProfileData,
  calculateProfileCompletion,
  canAccessResume,
  getPendingProposals,
  getUnlockThresholds,
} from "@/lib/profileManager";

const navigation = [
  {
    title: "Overview",
    icon: PanelTop,
    items: [
      { label: "Dashboard", href: "/candidate/dashboard", icon: LayoutDashboard },
      { label: "Notifications", href: "/candidate/notifications", icon: Bell },
    ],
  },
  {
    title: "My Profile",
    icon: UserCircle,
    items: [
      { label: "Master Profile", href: "/candidate/profile", icon: UserRound },
      { label: "Edit Profile", href: "/candidate/profile?mode=manual", icon: UserPen },
    ],
  },
  {
    title: "Resume & Documents",
    icon: FolderKanban,
    items: [
      { label: "Resume Builder", href: "/candidate/resume", icon: FileText },
      { label: "CV Builder", href: "/candidate/cv", icon: BookOpenText },
      { label: "Resume Templates", href: "/templates", icon: PanelsTopLeft },
      { label: "Cover Letter Builder", href: "/candidate/cover-letters", icon: Mail },
      { label: "Cover Letter Examples", href: "/cover-letter-examples", icon: MailOpen },
    ],
  },
  {
    title: "Portfolio",
    icon: GalleryVerticalEnd,
    items: [
      { label: "Online Portfolio", href: "/candidate/portfolio", icon: Globe },
    ],
  },
  {
    title: "Career & Jobs",
    icon: BriefcaseBusiness,
    items: [
      { label: "Find Jobs", href: "/candidate/jobs", icon: Search },
      { label: "Saved Jobs", href: "/candidate/saved-jobs", icon: Bookmark },
      { label: "Saved Searches & Alerts", href: "/candidate/saved-searches", icon: BellRing },
      { label: "Applications", href: "/candidate/applications", icon: ClipboardList },
    ],
  },
  {
    title: "Career Tools",
    icon: Wrench,
    items: [
      { label: "AI Agent Studio", href: "/candidate/ai-chat", icon: Bot },
      { label: "ATS Analyzer", href: "/candidate/ats", icon: ScanSearch },
      { label: "Interview Studio", href: "/candidate/interview", icon: MessagesSquare },
      { label: "Career Path", href: "/candidate/career-development", icon: Route },
    ],
  },
  {
    title: "Account",
    icon: Settings2,
    items: [
      { label: "Account Settings", href: "/candidate/settings", icon: Settings },
    ],
  },
  {
    title: "Support",
    icon: LifeBuoy,
    items: [
      { label: "Contact Support", href: "/contact", icon: Headset },
    ],
  },
];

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

function getInitials(name) {
  return String(name || "Candidate")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function CandidateSidebarNav({
  pathname,
  navigation,
  closeSidebar,
  collapsed,
  onExpandSidebar,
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
  const routeKey = `${pathname || ""}?${searchParams?.toString() || ""}`;
  const [expandedGroups, setExpandedGroups] = useState(
    () => new Set(["Overview", activeGroup?.title].filter(Boolean))
  );
  const [previousRouteKey, setPreviousRouteKey] = useState(routeKey);

  if (previousRouteKey !== routeKey) {
    setPreviousRouteKey(routeKey);
    if (activeGroup) {
      setExpandedGroups((current) => {
        if (current.has(activeGroup.title)) return current;
        return new Set([...current, activeGroup.title]);
      });
    }
  }

  function toggleGroup(title) {
    if (collapsed) {
      hideTooltip();
      setExpandedGroups((current) => new Set([...current, title]));
      onExpandSidebar();
      return;
    }

    setExpandedGroups((current) => {
      const next = new Set(current);
      if (next.has(title)) next.delete(title);
      else next.add(title);
      return next;
    });
  }

  return (
    <>
    <nav className="cs-sidebar-nav" aria-label="Candidate workspace" onScroll={hideTooltip}>
      {navigation.map((group) => {
        const GroupIcon = group.icon;
        const isExpanded = expandedGroups.has(group.title);
        const isGroupActive = activeGroup === group;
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
                  const Icon = item.icon;
                  const isActive = isNavigationActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => {
                        hideTooltip();
                        closeSidebar();
                      }}
                      aria-current={isActive ? "page" : undefined}
                      aria-label={collapsed ? item.label : undefined}
                      onMouseEnter={(event) => showTooltip(event, item.label)}
                      onMouseLeave={hideTooltip}
                      onFocus={(event) => showTooltip(event, item.label)}
                      onBlur={hideTooltip}
                      tabIndex={isExpanded ? 0 : -1}
                      className={`cs-nav-link ${isActive ? "cs-nav-active" : ""}`}
                    >
                      <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
                      <span>{item.label}</span>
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
  const [pendingCount, setPendingCount] = useState(0);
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
        'a[href]:not([tabindex="-1"]), button:not([disabled])'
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
  const [searchText, setSearchText] = useState("");
  const [profileRefreshKey, setProfileRefreshKey] = useState(0);

  // Load member and approved profile information.
  useEffect(() => {
    function loadMemberDetails() {
      const currentMember = authUser || getCurrentMember();
      const currentProfile = getProfileData();

      setMember(currentMember);
      setProfile(currentProfile);
      setCompletion(calculateProfileCompletion(currentProfile));
      setPendingCount(
        getPendingProposals().filter((p) => p.action !== "UNCHANGED").length
      );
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

  function handleSearch(event) {
    event.preventDefault();

    const query = searchText.trim();

    if (!query) {
      router.push("/candidate/jobs");
      closeSidebar();
      return;
    }

    router.push(
      `/candidate/jobs?search=${encodeURIComponent(query)}`
    );

    closeSidebar();
  }

  const memberName =
    profile?.personalInfo?.fullName ||
    member?.name ||
    "Candidate";

  const memberEmail =
    profile?.personalInfo?.email ||
    member?.email ||
    "";

  const initials = getInitials(memberName);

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

  const resumeUnlocked =
    profileLoaded && canAccessResume(profile);

  const isLocked =
    (isResumePage || isCvPage) && (!profileLoaded || !resumeUnlocked);



const { resume: resumeThreshold } = getUnlockThresholds();
const requiredCompletion = resumeThreshold;

  const lockedTitle = isCvPage
      ? "Unlock Your CV Builder"
    : "Unlock Your AI Resume Builder";

 const lockedDescription = isCvPage
    ? `Complete and approve at least ${resumeThreshold}% of your Master Profile to unlock your CV Builder.`
  : `Complete and approve at least ${resumeThreshold}% of your Master Profile to start building your professional resume.`;

  const remaining = Math.max(0, requiredCompletion - completion);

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
            <form
              className="cs-header-search"
              onSubmit={handleSearch}
            >
              <Search size={17} />

              <input
                id="cs-header-job-search"
                name="search"
                type="search"
                value={searchText}
                onChange={(event) =>
                  setSearchText(event.target.value)
                }
                placeholder="Search jobs..."
                aria-label="Search jobs"
              />

              <button
                type="submit"
                aria-label="Submit job search"
              >
                Search
              </button>
            </form>

            <ThemeToggle className="cs-topbar-theme-toggle" />

            <Link
              href="/candidate/notifications"
              className="cs-bell-btn"
              aria-label="Notifications"
              title="Notifications"
            >
              <Bell size={18} />
              {pendingCount > 0 && (
                <span className="cs-bell-badge">{pendingCount}</span>
              )}
            </Link>

            <div className="cs-profile-menu-wrap" ref={menuWrapRef}>
              <button
                type="button"
                className="cs-header-profile"
                onClick={() =>
                  setProfileMenuOpen((open) => !open)
                }
                aria-expanded={profileMenuOpen}
                aria-haspopup="true"
                aria-controls="cs-profile-dropdown"
              >
                <div className="cs-avatar">
                  {initials}
                </div>

                <div className="cs-header-profile-info">
                  <strong>{memberName}</strong>
                  <span>Candidate</span>
                </div>

                <ChevronDown size={16} />
              </button>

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

                      {resumeUnlocked ? (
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
                          title={`Complete ${resumeThreshold}% of your profile to unlock. Current: ${completion}%.`}
                        >
                          <LockKeyhole size={17} />
                          <span className="cs-dropdown-lock-copy">
                            <strong>Resume Builder</strong>
                            <small>
                              Complete {resumeThreshold}% of profile to unlock
                              {profileLoaded ? ` · ${completion}% complete` : " · Checking progress"}
                            </small>
                          </span>
                        </button>
                      )}

                      {resumeUnlocked ? (
                        <Link
                          href="/candidate/cv"
                          onClick={() => setProfileMenuOpen(false)}
                        >
                          <FileText size={17} />
                          CV Builder
                        </Link>
                      ) : (
                        <button
                          type="button"
                          className="cs-dropdown-locked"
                          disabled
                          title={`Complete ${resumeThreshold}% of your profile to unlock. Current: ${completion}%.`}
                        >
                          <LockKeyhole size={17} />
                          <span className="cs-dropdown-lock-copy">
                            <strong>CV Builder</strong>
                            <small>
                              Complete {resumeThreshold}% of profile to unlock
                              {profileLoaded ? ` · ${completion}% complete` : " · Checking progress"}
                            </small>
                          </span>
                        </button>
                      )}

                      <Link
                        href="/candidate/portfolio"
                        onClick={() => setProfileMenuOpen(false)}
                      >
                        <Globe size={17} />
                        Online Portfolio
                      </Link>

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
          {!profileLoaded && (isResumePage || isCvPage || isPortfolioPage) && (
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
                  <strong>{completion}%</strong>
                </div>

                <div
                  className="cs-access-progress-track"
                  role="progressbar"
                  aria-valuenow={completion}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="cs-access-progress-fill"
                    style={{ width: `${completion}%` }}
                  />
                </div>

                <div className="cs-access-progress-footer">
                  <span>
                    Required: {requiredCompletion}%
                  </span>
                  <span>
                    {remaining}% remaining
                  </span>
                </div>
              </div>

              <div className="cs-access-requirement">
                <CheckCircle2 size={19} />
                <span>
                  Only approved profile information counts toward completion.
                </span>
              </div>

              <Link
                href="/candidate/profile"
                className="cs-access-button"
              >
                Complete My Profile
                <ArrowRight size={18} />
              </Link>

              <span className="cs-access-note">
                Your progress is saved as you complete and approve profile sections.
              </span>
            </section>
          ) : (
            children
          )}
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
            <main className="cs-dashboard-content">{children}</main>
          </div>
        </div>
      }
    >
      <CandidateShellContent>{children}</CandidateShellContent>
    </Suspense>
  );
}
