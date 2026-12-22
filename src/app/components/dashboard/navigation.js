import {
  BriefcaseBusiness,
  ClipboardList,
  FileText,
  FolderKanban,
  Globe,
  LayoutDashboard,
  Mail,
  PanelTop,
  Search,
  UserRound,
} from "lucide-react";

export const navigation = [
  {
    title: "Workspace",
    icon: PanelTop,
    items: [
      { label: "Dashboard", href: "/candidate/dashboard", icon: LayoutDashboard },
      { label: "Master Profile", href: "/candidate/profile", icon: UserRound },
    ],
  },
  {
    title: "Documents",
    icon: FolderKanban,
    items: [
      { label: "Resumes & CVs", href: "/candidate/resume", icon: FileText },
      { label: "Cover Letters", href: "/candidate/cover-letters", icon: Mail },
      { label: "Portfolio", href: "/candidate/portfolio", icon: Globe },
    ],
  },
  {
    title: "Jobs",
    icon: BriefcaseBusiness,
    items: [
      { label: "Find Jobs", href: "/candidate/jobs", icon: Search },
      { label: "Applications", href: "/candidate/applications", icon: ClipboardList },
    ],
  },
];
