import CandidateDashboardClient from "./DashboardClientPage";

// Member sessions live in browser storage, so this route cannot produce a
// server-side instant shell without exposing the page before the member check.
export const instant = false;

export default function CandidateDashboardPage() {
  return <CandidateDashboardClient />;
}
