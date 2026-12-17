import { Suspense } from "react";
import AggregatedJobBoard from "@/app/components/jobs/AggregatedJobBoard";

export const instant = false;

export const metadata = {
  title: "Find Jobs | CareerSphere",
  description: "Search job opportunities by title, location, skills and work preference.",
};

export default function CandidateJobsPage() {
  return (
    <Suspense fallback={<div className="cs-page">Loading job search…</div>}>
      <AggregatedJobBoard basePath="/candidate/jobs" />
    </Suspense>
  );
}
