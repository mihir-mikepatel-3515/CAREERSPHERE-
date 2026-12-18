import {
  Bell,
  BellRing,
  BookOpenText,
  Bookmark,
  Bot,
  BriefcaseBusiness,
  ClipboardList,
  FileText,
  FolderKanban,
  GalleryVerticalEnd,
  Globe,
  Headset,
  LayoutDashboard,
  LifeBuoy,
  Mail,
  MailOpen,
  MessagesSquare,
  PanelTop,
  PanelsTopLeft,
  Route,
  ScanSearch,
  Search,
  Settings,
  Settings2,
  UserCircle,
  UserPen,
  UserRound,
  Wrench,
} from "lucide-react";

export const navigation = [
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
