import CandidateDashboardClient from "../../focus/Workspace";

export const metadata = {
  title: "Dashboard",
  description: "Create documents, find jobs and reopen saved work.",
};

// Member sessions live in browser storage, so this route cannot produce a
// server-side instant shell without exposing the page before the member check.
export const instant = false;

export default function CandidateDashboardPage() {
  return <CandidateDashboardClient />;
}
