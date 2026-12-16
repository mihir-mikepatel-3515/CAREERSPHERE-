
"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard,
  UserRound,
  UserPen,
  FileText,
  BriefcaseBusiness,
  Bookmark,
  ClipboardList,
  Globe,
  Mail,
  Settings,
  LogOut,
  Menu,
  X,
  Search,
  ChevronDown,
  CircleHelp,
  Home,
  LockKeyhole,
  ArrowRight,
  CheckCircle2,
  Orbit,
  Bell,
  Compass,
  MessageSquare,
  ScanSearch,
} from "lucide-react";

import { getCurrentMember, logoutMember } from "@/lib/memberAuth";
import ThemeToggle from "@/app/components/common/ThemeToggle";
import { scrollAndFocusTarget } from "@/lib/scrollToField";
import {
  getProfileData,
  calculateProfileCompletion,
  canAccessResume,
  canAccessPortfolio,
  getPendingProposals,
  getUnlockThresholds,
} from "@/lib/profileManager";

const navigation = [
  {
    title: "WORKSPACE",
    items: [
      {
        label: "Dashboard",
        href: "/candidate/dashboard",
        icon: LayoutDashboard,
      },
      {
        label: "Notifications",
        href: "/candidate/notifications",
        icon: Bell,
      },
    ],
  },
  {
    title: "YOUR PROFILE",
    items: [
      {
        label: "My Profile",
        href: "/candidate/profile",
        icon: UserRound,
      },
      {
        label: "Edit Profile",
        href: "/candidate/profile?mode=manual",
        icon: UserPen,
      },
    ],
  },
  {
    title: "BUILD & SHARE",
    items: [
      {
        label: "Resume Studio",
        href: "/candidate/resume",
        icon: FileText,
      },
      {
        label: "Cover Letter Studio",
        href: "/candidate/cover-letters",
        icon: Mail,
      },
      {
        label: "Portfolio Studio",
        href: "/candidate/portfolio",
        icon: Globe,
      },
    ],
  },
  {
    title: "FIND & TRACK WORK",
    items: [
      {
        label: "Find Jobs",
        href: "/candidate/jobs",
        icon: BriefcaseBusiness,
      },
      {
        label: "Saved Jobs",
        href: "/candidate/saved-jobs",
        icon: Bookmark,
      },
      {
        label: "Applications",
        href: "/candidate/applications",
        icon: ClipboardList,
      },
    ],
  },
  {
    title: "CAREER GROWTH",
    items: [
      {
        label: "ATS Analyzer",
        href: "/candidate/ats",
        icon: ScanSearch,
      },
      {
        label: "Interview Studio",
        href: "/candidate/interview",
        icon: MessageSquare,
      },
      {
        label: "Career Path",
        href: "/candidate/career-development",
        icon: Compass,
      },
    ],
  },
];

const PAGE_NAMES = {
  candidate: "Workspace",
  dashboard: "Dashboard",
  profile: "My Profile",
  resume: "Resume Studio",
  "cover-letters": "Cover Letter Studio",
  jobs: "Find Jobs",
  "saved-jobs": "Saved Jobs",
  applications: "Job Tracker",
  portfolio: "Portfolio Studio",
  ats: "ATS Analyzer",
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

function CandidateSidebarNav({ pathname, navigation, closeSidebar }) {
  const searchParams = useSearchParams();

  function isNavigationActive(href) {
    if (href === "/candidate/dashboard") {
      return (
        pathname === "/candidate/dashboard" ||
        pathname === "/candidate"
      );
    }

    if (href === "/candidate/profile?mode=manual") {
      return (
        pathname === "/candidate/profile" &&
        searchParams?.get("mode") === "manual"
      );
    }

    if (href === "/candidate/profile") {
      return (
        pathname === "/candidate/profile" &&
        searchParams?.get("mode") !== "manual"
      );
    }

    return (
      pathname === href ||
      pathname?.startsWith(`${href}/`)
    );
  }

  return (
    <nav className="cs-sidebar-nav">
      {navigation.map((group) => (
        <div className="cs-nav-group" key={group.title}>
          <p className="cs-nav-heading">
            {group.title}
          </p>

          {group.items.map((item) => {
            const Icon = item.icon;
            const isActive = isNavigationActive(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={closeSidebar}
                aria-current={isActive ? "page" : undefined}
                className={`cs-nav-link ${
                  isActive ? "cs-nav-active" : ""
                }`}
              >
                <Icon size={19} strokeWidth={1.8} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function CandidateShellContent({ children }) {
  const pathname = usePathname();
  const router = useRouter();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const menuWrapRef = useRef(null);
  const [prevPathname, setPrevPathname] = useState(pathname);

  useEffect(() => {
    function handleOutside(event) {
      if (menuWrapRef.current && !menuWrapRef.current.contains(event.target)) {
        setProfileMenuOpen(false);
      }
    }
    function handleEscape(event) {
      if (event.key === "Escape") {
        setProfileMenuOpen(false);
        setSidebarOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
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
      const currentMember = getCurrentMember();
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
  }, [pathname, profileRefreshKey]);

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
    setSidebarOpen(false);
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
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

  function isPathActive(href) {
    return pathname === href || pathname?.startsWith(`${href}/`);
  }

  const isResumePage =
    pathname === "/candidate/resume" ||
    pathname.startsWith("/candidate/resume/");

  const isPortfolioPage =
    pathname === "/candidate/portfolio" ||
    pathname.startsWith("/candidate/portfolio/");

  const resumeUnlocked =
    profileLoaded && canAccessResume(profile);

  const portfolioUnlocked =
    profileLoaded && canAccessPortfolio(profile);

  const isLocked =
    (isResumePage && (!profileLoaded || !resumeUnlocked)) ||
    (isPortfolioPage && (!profileLoaded || !portfolioUnlocked));



const { resume: resumeThreshold, portfolio: portfolioThreshold } = getUnlockThresholds();
const requiredCompletion = isPortfolioPage ? portfolioThreshold : resumeThreshold;

  const lockedTitle = isPortfolioPage
    ? "Unlock Your Professional Portfolio"
    : "Unlock Your AI Resume Builder";

 const lockedDescription = isPortfolioPage
  ? `Complete and approve at least ${portfolioThreshold}% of your Master Profile to unlock your professional portfolio.`
  : `Complete and approve at least ${resumeThreshold}% of your Master Profile to start building your professional resume.`;

  const remaining = Math.max(0, requiredCompletion - completion);

  return (
    <div className="cs-dashboard">
      {sidebarOpen && (
        <button
          type="button"
          className="cs-sidebar-overlay"
          onClick={closeSidebar}
          aria-label="Close sidebar"
        />
      )}

      <aside
        className={`cs-sidebar ${
          sidebarOpen ? "cs-sidebar-open" : ""
        }`}
      >
        <div className="cs-sidebar-brand">
          <Link
            href="/candidate/dashboard"
            className="cs-brand-logo"
            onClick={closeSidebar}
          >
            <span className="cs-brand-icon"><Orbit size={19} strokeWidth={2.2} /></span>
            <span>Career<span>Sphere</span></span>
          </Link>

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
          />
        </Suspense>

        <div className="cs-sidebar-bottom">
          <Link
            href="/candidate/settings"
            className={`cs-nav-link ${
              isPathActive("/candidate/settings")
                ? "cs-nav-active"
                : ""
            }`}
            onClick={closeSidebar}
          >
            <Settings size={19} />
            <span>Settings</span>
          </Link>

          <Link
            href="/jobs"
            className="cs-nav-link"
            onClick={closeSidebar}
          >
            <Home size={19} />
            <span>Explore Public Site</span>
          </Link>

          <button
            type="button"
            className="cs-nav-link cs-logout-link cs-sidebar-logout"
            onClick={handleLogout}
          >
            <LogOut size={19} />
            <span>Sign Out</span>
          </button>

          <div className="cs-sidebar-help">
            <div className="cs-help-icon">
              <CircleHelp size={20} />
            </div>

            <strong>Need help?</strong>
            <p>Our support team is here for you.</p>

            <Link href="/contact" onClick={closeSidebar}>
              Contact Support
            </Link>
          </div>
        </div>
      </aside>

      <div className="cs-dashboard-main">
        <header className="cs-topbar">
          <div className="cs-topbar-left">
            <button
              type="button"
              className="cs-mobile-menu"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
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
                <div className="cs-profile-dropdown">
                  <div className="cs-dropdown-member">
                    <strong>{memberName}</strong>
                    <span>{memberEmail}</span>
                  </div>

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
          {!profileLoaded && (isResumePage || isPortfolioPage) && (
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
